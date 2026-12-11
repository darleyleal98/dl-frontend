"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  createHomeSection,
  duplicateHomeSection,
  fetchHomeSections,
  patchHomeSection,
  reorderHomeSections,
} from "@/features/admin/api";
import { HomePreview } from "@/features/admin/components/HomePreview";
import { SectionEditor, typeChoice } from "@/features/admin/components/SectionEditor";
import { friendlyAdminError } from "@/features/admin/errors";
import {
  componentTypes,
  sectionPatch,
  sectionThumb,
  statusLabels,
  type ComponentType,
  type HomeSection,
  type SectionStatus,
} from "@/features/admin/home";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { useTx } from "@/features/shell/i18n";
import { LoadingState } from "@/features/shell/components/LoadingState";

type Notice = {
  title: string;
  message: string;
  confirm: string;
  dismiss?: string;
  onConfirm: () => void;
};

export function LayoutBoard() {
  const tx = useTx();
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<"all" | SectionStatus>("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<HomeSection | null>(null);
  const [preview, setPreview] = useState(false);
  const [draft, setDraft] = useState<HomeSection | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const dirty = useRef(false);
  const pushed = useRef(false);
  const skipPop = useRef(false);
  const previewPushed = useRef(false);

  const markDirty = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  const closeEditor = useCallback(() => {
    dirty.current = false;
    setEditing(null);
    if (!pushed.current) return;
    pushed.current = false;
    skipPop.current = true;
    window.history.back();
  }, []);

  const openPreview = useCallback(() => {
    window.history.pushState(window.history.state, "", window.location.href);
    previewPushed.current = true;
    setPreview(true);
  }, []);

  const closePreview = useCallback(() => {
    setPreview(false);
    if (!previewPushed.current) return;
    previewPushed.current = false;
    skipPop.current = true;
    window.history.back();
  }, []);

  const askLeave = useCallback(() => {
    setNotice({
      title: "Alterações sem salvar",
      message: "Há alterações sem salvar. Deseja sair sem salvar?",
      confirm: "Sair sem salvar",
      dismiss: "Continuar editando",
      onConfirm: closeEditor,
    });
  }, [closeEditor]);

  useEffect(() => {
    if (!editing || pushed.current) return;
    window.history.pushState(window.history.state, "", window.location.href);
    pushed.current = true;
  }, [editing]);

  useEffect(() => {
    function onPop() {
      if (skipPop.current) {
        skipPop.current = false;
        return;
      }
      if (previewPushed.current) {
        previewPushed.current = false;
        setPreview(false);
        return;
      }
      if (!pushed.current) return;
      pushed.current = false;
      if (!dirty.current) {
        setEditing(null);
        return;
      }
      window.history.pushState(window.history.state, "", window.location.href);
      pushed.current = true;
      askLeave();
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [askLeave]);

  const fail = useCallback((message: string) => {
    setNotice({
      title: "Não foi possível concluir",
      message,
      confirm: "Entendi",
      onConfirm: () => undefined,
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchHomeSections()
      .then((list) => {
        if (!cancelled) setSections(list);
      })
      .catch((error) => {
        if (!cancelled) fail(friendlyAdminError(error));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [fail]);

  const visible = useMemo(
    () => sections.filter((section) => filter === "all" || section.status === filter),
    [sections, filter],
  );

  const previewSections = useMemo(
    () => (editing && draft?.id === editing.id ? sections.map((item) => (item.id === draft.id ? draft : item)) : sections),
    [sections, editing, draft],
  );

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = visible.findIndex((item) => item.id === active.id);
    const newIndex = visible.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const moved = arrayMove(visible, oldIndex, newIndex);
    const moving = new Set(visible.map((item) => item.id));
    let cursor = 0;
    const next = sections
      .map((item) => (moving.has(item.id) ? moved[cursor++] : item))
      .map((item, position) => ({ ...item, position }));
    const previous = sections;
    setSections(next);
    void reorderHomeSections(next.map((item) => item.id)).catch((error) => {
      setSections(previous);
      fail(friendlyAdminError(error));
    });
  }

  async function add(type: ComponentType) {
    setSaving(true);
    try {
      const created = await createHomeSection(type, sections.length);
      setSections((current) => [...current, { ...created, position: current.length }]);
      setAdding(false);
      setEditing(created);
    } catch (error) {
      fail(friendlyAdminError(error));
    } finally {
      setSaving(false);
    }
  }

  async function save(next: HomeSection) {
    const current = sections.find((item) => item.id === next.id);
    if (!current) return;
    const body = sectionPatch(current, next);
    setSaving(true);
    try {
      await patchHomeSection(next.id, body);
      setSections((list) => list.map((item) => (item.id === next.id ? next : item)));
      closeEditor();
    } catch (error) {
      fail(friendlyAdminError(error));
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(section: HomeSection, status: SectionStatus) {
    try {
      const updated = await patchHomeSection(section.id, { status });
      setSections((list) =>
        list.map((item) => (item.id === section.id ? { ...(updated || item), status } : item)),
      );
    } catch (error) {
      fail(friendlyAdminError(error));
    }
  }

  async function duplicate(section: HomeSection) {
    setSaving(true);
    try {
      const created = await duplicateHomeSection(section, sections.length);
      setSections((list) => [...list, created]);
      setEditing(created);
    } catch (error) {
      fail(friendlyAdminError(error));
    } finally {
      setSaving(false);
    }
  }

  function requestClose(changed: boolean) {
    if (changed) askLeave();
    else closeEditor();
  }

  if (!ready) return <LoadingState />;

  return (
    <div className="home-admin">
      <div className="home-admin-bar">
        <label>
          {tx("Status")}
          <select value={filter} onChange={(event) => setFilter(event.target.value as "all" | SectionStatus)}>
            <option value="all">{tx("Todos")}</option>
            {(Object.keys(statusLabels) as SectionStatus[]).map((status) => (
              <option key={status} value={status}>
                {tx(statusLabels[status])}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => setAdding((value) => !value)}>
          {tx("Adicionar bloco")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={openPreview} disabled={!sections.length}>
          {tx("Ver como fica")}
        </button>
      </div>

      {adding ? (
        <div className="home-types" role="group" aria-label={tx("Tipo de bloco")}>
          {componentTypes.map((type) => (
            <button key={type} type="button" disabled={saving} onClick={() => void add(type)}>
              {tx(typeChoice[type])}
            </button>
          ))}
        </div>
      ) : null}

      {!sections.length ? <p className="fine">{tx("Nenhum bloco ainda. Adicione o primeiro.")}</p> : null}
      {sections.length > 0 && !visible.length ? <p className="fine">{tx("Nenhum bloco neste estado.")}</p> : null}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={visible.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          <ul className="home-list">
            {visible.map((section) => (
              <SectionCard
                key={section.id}
                section={section}
                onEdit={() => setEditing(section)}
                onPublish={() => void setStatus(section, section.status === "published" ? "draft" : "published")}
                onDuplicate={() => void duplicate(section)}
                onArchive={() => void setStatus(section, "archived")}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      {editing ? (
        <SectionEditor
          key={editing.id}
          section={editing}
          saving={saving}
          onSave={(next) => void save(next)}
          onCancel={requestClose}
          onError={fail}
          onDirtyChange={markDirty}
          onDraftChange={setDraft}
        />
      ) : null}

      {preview ? <HomePreview sections={previewSections} onClose={closePreview} /> : null}

      {notice ? (
        <DlDialog
          title={notice.title}
          message={notice.message}
          confirmLabel={notice.confirm}
          dismissLabel={notice.dismiss}
          onConfirm={() => {
            notice.onConfirm();
            setNotice(null);
          }}
          onDismiss={() => setNotice(null)}
        />
      ) : null}
    </div>
  );
}

function SectionCard({
  section,
  onEdit,
  onPublish,
  onDuplicate,
  onArchive,
}: {
  section: HomeSection;
  onEdit: () => void;
  onPublish: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
}) {
  const tx = useTx();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });
  const thumb = sectionThumb(section);
  const title = section.title_i18n.pt || tx(typeChoice[section.component_type]);

  return (
    <li
      ref={setNodeRef}
      className={isDragging ? "home-card is-dragging" : "home-card"}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button type="button" className="home-grip" aria-label={tx("Arrastar {title}", { title })} {...attributes} {...listeners}>
        <span className="layout-grip" />
      </button>
      {thumb ? <img className="home-thumb" src={thumb} alt="" /> : <span className="home-thumb is-empty" />}
      <button type="button" className="home-card-main" onClick={onEdit}>
        <span className="kicker">{tx(typeChoice[section.component_type])}</span>
        <strong>{title}</strong>
        <span>{tx(statusLabels[section.status])}</span>
      </button>
      <div className="home-card-actions">
        <button type="button" onClick={onPublish}>
          {tx(section.status === "published" ? "Despublicar" : "Publicar")}
        </button>
        <button type="button" onClick={onDuplicate}>
          {tx("Duplicar")}
        </button>
        <button type="button" onClick={onArchive} disabled={section.status === "archived"}>
          {tx("Arquivar")}
        </button>
      </div>
    </li>
  );
}
