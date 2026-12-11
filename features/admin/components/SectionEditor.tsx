"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { fetchAdminOptions, imageFileIssue, uploadMedia } from "@/features/admin/api";
import { friendlyAdminError } from "@/features/admin/errors";
import {
  emptyText,
  plainText,
  statusLabels,
  toIsoUtc,
  toLocalInput,
  type CatalogOption,
  type ComponentType,
  type HomeSection,
  type I18nText,
  type SectionStatus,
} from "@/features/admin/home";
import { useTx } from "@/features/shell/i18n";

type Locale = "pt" | "en";

const typeChoice: Record<ComponentType, string> = {
  hero_banner: "Banner",
  editorial_text: "Texto",
  image_section: "Imagem",
  product_carousel: "Produtos",
  collection_grid: "Coleções",
  category_section: "Categorias",
  promotional_banner: "Promoção",
  line_cards: "Linhas",
};

export function SectionEditor({
  section,
  saving,
  onSave,
  onCancel,
  onError,
  onDirtyChange,
  onDraftChange,
}: {
  section: HomeSection;
  saving: boolean;
  onSave: (next: HomeSection) => void;
  onCancel: (dirty: boolean) => void;
  onError: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onDraftChange?: (draft: HomeSection) => void;
}) {
  const tx = useTx();
  const [draft, setDraft] = useState(section);
  const [locale, setLocale] = useState<Locale>("pt");
  const [heroMode, setHeroMode] = useState<"slug" | "image">(
    section.component_type === "hero_banner" && "banner_slug" in section.payload ? "slug" : "image",
  );
  const dirty = JSON.stringify(draft) !== JSON.stringify(section);
  const titleId = useId();

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    onDraftChange?.(draft);
  }, [draft, onDraftChange]);

  function setText(key: "title_i18n" | "subtitle_i18n" | "description_i18n", value: string) {
    setDraft((current) => ({
      ...current,
      [key]: { ...current[key], [locale]: plainText(value) },
    }));
  }

  function setPayload(payload: HomeSection["payload"]) {
    setDraft((current) => ({ ...current, payload }));
  }

  function validate(next: HomeSection) {
    if (!next.title_i18n.pt.trim()) return "O título em português é obrigatório.";
    if (next.publish_at && next.unpublish_at && Date.parse(next.unpublish_at) <= Date.parse(next.publish_at)) {
      return "O fim deve ser depois do início.";
    }
    const payload = next.payload;
    if ("alt_i18n" in payload && (!payload.alt_i18n.pt.trim() || !payload.alt_i18n.en.trim())) {
      return "Informe o texto alternativo em português e em inglês.";
    }
    if ("body_i18n" in payload && !payload.body_i18n.pt.trim()) return "O texto em português é obrigatório.";
    if ("banner_slug" in payload && !payload.banner_slug.trim()) return "Informe o identificador do banner.";
    if ("image_url" in payload && !payload.image_url) return "Envie uma imagem.";
    if (next.component_type === "promotional_banner" && "link_url" in payload && !payload.link_url?.trim()) {
      return "Informe o link.";
    }
    return null;
  }

  return (
    <form
      className="home-editor"
      onSubmit={(event) => {
        event.preventDefault();
        const issue = validate(draft);
        if (issue) {
          onError(issue);
          return;
        }
        onSave(draft);
      }}
    >
      <div className="home-editor-bar">
        <h2 id={titleId}>{tx(typeChoice[draft.component_type])}</h2>
        <div className="home-tabs" role="tablist" aria-label={tx("Idioma do texto")}>
          {(["pt", "en"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={locale === item}
              className={locale === item ? "is-on" : ""}
              onClick={() => setLocale(item)}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <label>
        {tx("Título")}
        <input value={draft.title_i18n[locale]} onChange={(event) => setText("title_i18n", event.target.value)} required={locale === "pt"} />
      </label>
      <label>
        {tx("Subtítulo")}
        <input value={draft.subtitle_i18n[locale]} onChange={(event) => setText("subtitle_i18n", event.target.value)} />
      </label>
      <label>
        {tx("Descrição")}
        <textarea rows={3} value={draft.description_i18n[locale]} onChange={(event) => setText("description_i18n", event.target.value)} />
      </label>

      {draft.component_type === "hero_banner" ? (
        <div className="home-tabs" role="group" aria-label={tx("Forma do banner")}>
          <button
            type="button"
            className={heroMode === "slug" ? "is-on" : ""}
            onClick={() => {
              setHeroMode("slug");
              setPayload({ banner_slug: "banner_slug" in draft.payload ? draft.payload.banner_slug : "" });
            }}
          >
            {tx("Identificador")}
          </button>
          <button
            type="button"
            className={heroMode === "image" ? "is-on" : ""}
            onClick={() => {
              setHeroMode("image");
              setPayload(
                "image_url" in draft.payload
                  ? draft.payload
                  : { image_asset_id: "", image_url: "", alt_i18n: emptyText(), cta_i18n: emptyText() },
              );
            }}
          >
            {tx("Imagem")}
          </button>
        </div>
      ) : null}

      <PayloadFields
        section={draft}
        locale={locale}
        onChange={setPayload}
        onError={onError}
      />

      <label>
        {tx("Status")}
        <select
          value={draft.status}
          onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value as SectionStatus }))}
        >
          {(Object.keys(statusLabels) as SectionStatus[]).map((status) => (
            <option key={status} value={status}>
              {tx(statusLabels[status])}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tx("Publicar em")}
        <input
          type="datetime-local"
          value={toLocalInput(draft.publish_at)}
          onChange={(event) => setDraft((current) => ({ ...current, publish_at: toIsoUtc(event.target.value) }))}
        />
      </label>
      <label>
        {tx("Encerrar em")}
        <input
          type="datetime-local"
          value={toLocalInput(draft.unpublish_at)}
          onChange={(event) => setDraft((current) => ({ ...current, unpublish_at: toIsoUtc(event.target.value) }))}
        />
      </label>

      <div className="home-editor-actions">
        <button className="btn" type="submit" disabled={saving}>
          {saving ? tx("Salvando") : tx("Salvar")}
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => onCancel(dirty)}>
          {tx("Cancelar")}
        </button>
      </div>
    </form>
  );
}

function PayloadFields({
  section,
  locale,
  onChange,
  onError,
}: {
  section: HomeSection;
  locale: Locale;
  onChange: (payload: HomeSection["payload"]) => void;
  onError: (message: string) => void;
}) {
  const tx = useTx();
  const payload = section.payload;

  if ("banner_slug" in payload) {
    return (
      <label>
        {tx("Identificador do banner")}
        <input value={payload.banner_slug} onChange={(event) => onChange({ banner_slug: plainText(event.target.value) })} />
      </label>
    );
  }

  if ("body_i18n" in payload) {
    return (
      <label>
        {tx("Texto")}
        <textarea
          rows={6}
          value={payload.body_i18n[locale]}
          onChange={(event) => onChange({ body_i18n: { ...payload.body_i18n, [locale]: plainText(event.target.value) } })}
        />
      </label>
    );
  }

  if ("product_slugs" in payload || "collection_slugs" in payload || "category_slugs" in payload) {
    const kind = "product_slugs" in payload ? "products" : "collection_slugs" in payload ? "collections" : "categories";
    const selected =
      "product_slugs" in payload
        ? payload.product_slugs
        : "collection_slugs" in payload
          ? payload.collection_slugs
          : payload.category_slugs;
    const key = kind === "products" ? "product_slugs" : kind === "collections" ? "collection_slugs" : "category_slugs";
    return (
      <SlugPicker
        kind={kind}
        selected={selected}
        onChange={(slugs) => onChange({ [key]: slugs } as HomeSection["payload"])}
        onError={onError}
      />
    );
  }

  if ("lines" in payload) {
    return (
      <fieldset>
        <legend>{tx("Linhas")}</legend>
        {(["casa", "vestuario"] as const).map((line) => (
          <label key={line} className="home-check">
            <input
              type="checkbox"
              checked={payload.lines.includes(line)}
              onChange={(event) => {
                const lines = event.target.checked
                  ? [...payload.lines, line]
                  : payload.lines.filter((item) => item !== line);
                onChange({ lines });
              }}
            />
            {tx(line === "casa" ? "Casa" : "Vestir")}
          </label>
        ))}
      </fieldset>
    );
  }

  if ("image_url" in payload) {
    return (
      <ImageFields
        payload={payload}
        locale={locale}
      showAlign={"align" in payload}
      showCta={section.component_type === "hero_banner" || section.component_type === "promotional_banner"}
      requireLink={section.component_type === "promotional_banner"}
        onChange={onChange}
        onError={onError}
      />
    );
  }

  return null;
}

function ImageFields({
  payload,
  locale,
  showAlign,
  showCta,
  requireLink,
  onChange,
  onError,
}: {
  payload: {
    image_asset_id: string;
    image_url: string;
    alt_i18n: I18nText;
    link_url?: string;
    align?: "left" | "center" | "right";
    cta_i18n?: I18nText;
  };
  locale: Locale;
  showAlign: boolean;
  showCta: boolean;
  requireLink: boolean;
  onChange: (payload: HomeSection["payload"]) => void;
  onError: (message: string) => void;
}) {
  const tx = useTx();
  const [sending, setSending] = useState(false);

  async function onFile(file: File | null) {
    const issue = imageFileIssue(file);
    if (issue || !file) {
      onError(issue || "Escolha uma imagem.");
      return;
    }
    setSending(true);
    try {
      const asset = await uploadMedia(file);
      onChange({ ...payload, image_asset_id: asset.id, image_url: asset.public_url });
    } catch (error) {
      onError(friendlyAdminError(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <label>
        {tx("Imagem")}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = "";
            void onFile(file);
          }}
        />
      </label>
      <p className="fine">{sending ? tx("Enviando") : tx("JPG, PNG ou WebP. Até 5 MB.")}</p>
      {payload.image_url ? <img className="home-thumb" src={payload.image_url} alt={payload.alt_i18n.pt || tx("Prévia")} /> : null}
      <label>
        {tx("Texto alternativo")}
        <input
          value={payload.alt_i18n[locale]}
          onChange={(event) => onChange({ ...payload, alt_i18n: { ...payload.alt_i18n, [locale]: plainText(event.target.value) } })}
        />
      </label>
      <label>
        {tx("Link")}
        <input
          value={payload.link_url || ""}
          required={requireLink}
          onChange={(event) => onChange({ ...payload, link_url: plainText(event.target.value) })}
        />
      </label>
      {showCta ? (
        <label>
          {tx("Chamada")}
          <input
            value={payload.cta_i18n?.[locale] || ""}
            onChange={(event) =>
              onChange({
                ...payload,
                cta_i18n: { ...(payload.cta_i18n || emptyText()), [locale]: plainText(event.target.value) },
              })
            }
          />
        </label>
      ) : null}
      {showAlign ? (
        <label>
          {tx("Alinhamento")}
          <select
            value={payload.align || "center"}
            onChange={(event) => onChange({ ...payload, align: event.target.value as "left" | "center" | "right" })}
          >
            <option value="left">{tx("Esquerda")}</option>
            <option value="center">{tx("Centro")}</option>
            <option value="right">{tx("Direita")}</option>
          </select>
        </label>
      ) : null}
    </>
  );
}

function SlugPicker({
  kind,
  selected,
  onChange,
  onError,
}: {
  kind: "products" | "categories" | "collections";
  selected: string[];
  onChange: (slugs: string[]) => void;
  onError: (message: string) => void;
}) {
  const tx = useTx();
  const [options, setOptions] = useState<CatalogOption[]>([]);
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAdminOptions(kind)
      .then((list) => {
        if (!cancelled) setOptions(list);
      })
      .catch((error) => {
        if (!cancelled) onError(friendlyAdminError(error));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, onError]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return options.filter((item) => !term || item.label.toLowerCase().includes(term) || item.slug.includes(term));
  }, [options, query]);

  const labels = new Map(options.map((item) => [item.slug, item.label]));

  function move(slug: string, direction: -1 | 1) {
    const index = selected.indexOf(slug);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= selected.length) return;
    const copy = [...selected];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    onChange(copy);
  }

  return (
    <fieldset>
      <legend>{tx(kind === "products" ? "Produtos" : kind === "categories" ? "Categorias" : "Coleções")}</legend>
      <label>
        {tx("Buscar")}
        <input value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <ul className="home-options">
        {visible.map((item) => {
          const checked = selected.includes(item.slug);
          return (
            <li key={item.slug}>
              <label className="home-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onChange(checked ? selected.filter((slug) => slug !== item.slug) : [...selected, item.slug])}
                />
                {item.label}
              </label>
            </li>
          );
        })}
      </ul>
      {ready && !visible.length ? <p className="fine">{tx("Nada encontrado.")}</p> : null}
      {selected.length ? (
        <ol className="home-chosen">
          {selected.map((slug, index) => (
            <li key={slug}>
              <span>{labels.get(slug) || slug}</span>
              <button type="button" onClick={() => move(slug, -1)} disabled={index === 0}>
                {tx("Subir")}
              </button>
              <button type="button" onClick={() => move(slug, 1)} disabled={index === selected.length - 1}>
                {tx("Descer")}
              </button>
              <button type="button" onClick={() => onChange(selected.filter((item) => item !== slug))}>
                {tx("Remover")}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </fieldset>
  );
}

export { typeChoice };
