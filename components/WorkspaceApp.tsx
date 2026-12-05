"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type {
  BaseData,
  Field,
  FieldType,
  GridRecord,
  SavedView,
  TableData,
  WorkspaceSummary,
} from "@/lib/types";

type ModalKind =
  | "createWorkspace"
  | "createBase"
  | "renameBase"
  | "deleteBase"
  | "createTable"
  | "renameTable"
  | "deleteTable"
  | "createField"
  | "renameField"
  | "deleteField"
  | "createView"
  | "renameView"
  | "deleteView"
  | "deleteRecord";

type ModalState = { kind: ModalKind; targetId?: string } | null;
type Filter = { fieldId: string; value: string };
type SortState = { fieldId: string; direction: "asc" | "desc" } | null;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error ?? `Request failed (${response.status}).`);
  }
  return result as T;
}

function routeFor(baseId: string, tableId: string) {
  return `/base/${baseId}/table/${tableId}`;
}

function fieldGlyph(type: FieldType) {
  switch (type) {
    case "text": return "Aa";
    case "number": return "#";
    case "singleSelect": return "◉";
    case "date": return "▦";
    case "checkbox": return "☑";
  }
}

function displayValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "Checked" : "Unchecked";
  if (value === null || value === undefined) return "";
  return String(value);
}

export function WorkspaceApp() {
  const pathname = usePathname();
  const router = useRouter();
  const match = pathname.match(/\/base\/([^/]+)\/table\/([^/]+)/);
  const routeBaseId = match?.[1] ?? null;
  const routeTableId = match?.[2] ?? null;

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [base, setBase] = useState<BaseData | null>(null);
  const [table, setTable] = useState<TableData | null>(null);
  const [activeViewId, setActiveViewId] = useState("");
  const [filters, setFilters] = useState<Filter[]>([]);
  const [sort, setSort] = useState<SortState>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<ModalState>(null);
  const [modalName, setModalName] = useState("");
  const [modalType, setModalType] = useState<FieldType>("text");
  const [modalOptions, setModalOptions] = useState("Planned, In progress, Done");
  const [openMenu, setOpenMenu] = useState<"workspace" | "base" | "filter" | null>(null);
  const [tableMenuId, setTableMenuId] = useState("");
  const [fieldMenuId, setFieldMenuId] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeWorkspace = workspaces.find((item) => item.id === workspaceId) ?? workspaces[0] ?? null;

  const refreshWorkspaces = useCallback(async () => {
    const result = await api<WorkspaceSummary[]>("/api/workspaces");
    setWorkspaces(result);
    if (!workspaceId && result[0]) setWorkspaceId(result[0].id);
    return result;
  }, [workspaceId]);

  const refreshBase = useCallback(async (baseId: string) => {
    const result = await api<BaseData>(`/api/bases/${baseId}`);
    setBase(result);
    setWorkspaceId(result.workspaceId);
    return result;
  }, []);

  const refreshTable = useCallback(async (tableId: string) => {
    const result = await api<TableData>(`/api/tables/${tableId}`);
    setTable(result);
    setActiveViewId((active) =>
      result.views.some((view) => view.id === active) ? active : result.views[0]?.id ?? "",
    );
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    api<WorkspaceSummary[]>("/api/workspaces")
      .then((result) => {
        if (!active) return;
        setWorkspaces(result);
        const selected = result.find((item) => item.id === workspaceId) ?? result[0];
        if (selected) setWorkspaceId(selected.id);
        setError("");
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load your workspace.");
      })
      .finally(() => {
        if (active && !routeBaseId) setLoading(false);
      });
    return () => { active = false; };
    // The initial workspace list is intentionally fetched once; route changes load their own data below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!routeBaseId || !routeTableId) {
      return;
    }

    let active = true;
    Promise.all([
      api<BaseData>(`/api/bases/${routeBaseId}`),
      api<TableData>(`/api/tables/${routeTableId}`),
    ])
      .then(([nextBase, nextTable]) => {
        if (!active) return;
        if (nextTable.baseId !== nextBase.id) throw new Error("That table is not in this base.");
        setError("");
        setBase(nextBase);
        setTable(nextTable);
        setWorkspaceId(nextBase.workspaceId);
        setActiveViewId(nextTable.views[0]?.id ?? "");
        const initialView = nextTable.views[0];
        setFilters(initialView?.filters ?? []);
        setSort(initialView?.sortFieldId
          ? { fieldId: initialView.sortFieldId, direction: initialView.sortDirection }
          : null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not open this table.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [pathname, routeBaseId, routeTableId]);

  useEffect(() => {
    if (pathname !== "/" || !workspaces.length || loading) return;
    const preferred = workspaces.find((item) => item.id === workspaceId) ?? workspaces[0];
    const firstBase = preferred?.bases[0];
    if (firstBase) {
      api<BaseData>(`/api/bases/${firstBase.id}`)
        .then((result) => {
          const firstTable = result.tables[0];
          if (firstTable) router.replace(routeFor(result.id, firstTable.id));
          else setBase(result);
        })
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not open the base."));
    }
  }, [loading, pathname, router, workspaceId, workspaces]);

  const run = useCallback(async (operation: () => Promise<void>, successMessage?: string) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await operation();
      if (successMessage) setNotice(successMessage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The change could not be saved.");
    } finally {
      setSaving(false);
    }
  }, []);

  const openModal = (kind: ModalKind, targetId?: string) => {
    const field = table?.fields.find((item) => item.id === targetId);
    const view = table?.views.find((item) => item.id === targetId);
    const selectedName = kind === "renameBase" ? base?.name
      : kind === "renameTable" ? table?.name
      : kind === "renameField" ? field?.name
      : kind === "renameView" ? view?.name
      : "";
    setModalName(selectedName ?? "");
    setModalType(field?.type ?? "text");
    setModalOptions(field?.options.join(", ") ?? "Planned, In progress, Done");
    setModal({ kind, targetId });
    setOpenMenu(null);
    setFieldMenuId("");
    setTableMenuId("");
  };

  const changeRoute = (nextBaseId: string, nextTableId: string, replace = false) => {
    const nextPath = routeFor(nextBaseId, nextTableId);
    if (replace) router.replace(nextPath);
    else router.push(nextPath);
  };

  const selectWorkspace = async (selected: WorkspaceSummary) => {
    setWorkspaceId(selected.id);
    setOpenMenu(null);
    const firstBase = selected.bases[0];
    if (!firstBase) {
      setBase(null);
      setTable(null);
      router.push("/");
      return;
    }
    await run(async () => {
      const nextBase = await api<BaseData>(`/api/bases/${firstBase.id}`);
      setBase(nextBase);
      if (nextBase.tables[0]) changeRoute(nextBase.id, nextBase.tables[0].id);
      else router.push("/");
    });
  };

  const handleModalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal) return;
    const currentModal = modal;
    const options = modalOptions.split(",").map((item) => item.trim()).filter(Boolean);

    await run(async () => {
      switch (currentModal.kind) {
        case "createWorkspace": {
          const created = await api<{ id: string }>("/api/workspaces", {
            method: "POST",
            body: JSON.stringify({ name: modalName }),
          });
          const nextWorkspaces = await refreshWorkspaces();
          const selected = nextWorkspaces.find((item) => item.id === created.id);
          if (selected) await selectWorkspace(selected);
          break;
        }
        case "createBase": {
          if (!activeWorkspace) throw new Error("Choose a workspace first.");
          const created = await api<BaseData>("/api/bases", {
            method: "POST",
            body: JSON.stringify({ name: modalName, workspaceId: activeWorkspace.id }),
          });
          await refreshWorkspaces();
          if (created.tables[0]) changeRoute(created.id, created.tables[0].id);
          break;
        }
        case "renameBase":
          if (!base) break;
          await api(`/api/bases/${base.id}`, { method: "PATCH", body: JSON.stringify({ name: modalName }) });
          await refreshBase(base.id);
          await refreshWorkspaces();
          break;
        case "deleteBase": {
          if (!base) break;
          const deletedId = base.id;
          await api(`/api/bases/${deletedId}`, { method: "DELETE" });
          const nextWorkspaces = await refreshWorkspaces();
          const fallback = nextWorkspaces.find((item) => item.id === workspaceId)?.bases[0];
          if (fallback) {
            const fallbackBase = await api<BaseData>(`/api/bases/${fallback.id}`);
            if (fallbackBase.tables[0]) changeRoute(fallbackBase.id, fallbackBase.tables[0].id);
            else router.push("/");
          } else {
            setBase(null);
            setTable(null);
            router.push("/");
          }
          break;
        }
        case "createTable": {
          if (!base) break;
          const created = await api<TableData>(`/api/bases/${base.id}/tables`, {
            method: "POST",
            body: JSON.stringify({ name: modalName }),
          });
          await refreshBase(base.id);
          await refreshWorkspaces();
          changeRoute(base.id, created.id);
          break;
        }
        case "renameTable":
          if (!table) break;
          await api(`/api/tables/${table.id}`, { method: "PATCH", body: JSON.stringify({ name: modalName }) });
          await refreshTable(table.id);
          await refreshBase(table.baseId);
          break;
        case "deleteTable": {
          if (!table || !base) break;
          const deletedId = table.id;
          await api(`/api/tables/${deletedId}`, { method: "DELETE" });
          const nextBase = await refreshBase(base.id);
          await refreshWorkspaces();
          const fallback = nextBase.tables.find((item) => item.id !== deletedId) ?? nextBase.tables[0];
          if (fallback) changeRoute(nextBase.id, fallback.id);
          else {
            setTable(null);
            router.push("/");
          }
          break;
        }
        case "createField": {
          if (!table) break;
          const nextTable = await api<TableData>(`/api/tables/${table.id}/fields`, {
            method: "POST",
            body: JSON.stringify({ name: modalName, type: modalType, options }),
          });
          setTable(nextTable);
          break;
        }
        case "renameField": {
          if (!table || !currentModal.targetId) break;
          const nextTable = await api<TableData>(`/api/tables/${table.id}/fields/${currentModal.targetId}`, {
            method: "PATCH",
            body: JSON.stringify({ name: modalName, type: modalType, options }),
          });
          setTable(nextTable);
          break;
        }
        case "deleteField": {
          if (!table || !currentModal.targetId) break;
          const nextTable = await api<TableData>(`/api/tables/${table.id}/fields/${currentModal.targetId}`, {
            method: "DELETE",
          });
          setTable(nextTable);
          break;
        }
        case "createView": {
          if (!table) break;
          const nextTable = await api<TableData>(`/api/tables/${table.id}/views`, {
            method: "POST",
            body: JSON.stringify({
              name: modalName,
              filters,
              sortFieldId: sort?.fieldId ?? null,
              sortDirection: sort?.direction ?? "asc",
            }),
          });
          const nextView = nextTable.views.at(-1);
          setTable(nextTable);
          setActiveViewId(nextView?.id ?? "");
          setFilters(nextView?.filters ?? []);
          setSort(nextView?.sortFieldId ? {
            fieldId: nextView.sortFieldId,
            direction: nextView.sortDirection,
          } : null);
          break;
        }
        case "renameView": {
          if (!table || !currentModal.targetId) break;
          const nextTable = await api<TableData>(`/api/tables/${table.id}/views/${currentModal.targetId}`, {
            method: "PATCH",
            body: JSON.stringify({ name: modalName }),
          });
          setTable(nextTable);
          break;
        }
        case "deleteView": {
          if (!table || !currentModal.targetId) break;
          const nextTable = await api<TableData>(`/api/tables/${table.id}/views/${currentModal.targetId}`, {
            method: "DELETE",
          });
          setTable(nextTable);
          const nextView = nextTable.views[0];
          setActiveViewId(nextView?.id ?? "");
          setFilters(nextView?.filters ?? []);
          setSort(nextView?.sortFieldId ? {
            fieldId: nextView.sortFieldId,
            direction: nextView.sortDirection,
          } : null);
          break;
        }
        case "deleteRecord":
          if (!table || !currentModal.targetId) break;
          await api(`/api/tables/${table.id}/records/${currentModal.targetId}`, { method: "DELETE" });
          setTable((current) => current
            ? { ...current, records: current.records.filter((record) => record.id !== currentModal.targetId) }
            : current);
          break;
      }
      setModal(null);
    });
  };

  const addRecord = () => {
    if (!table) return;
    void run(async () => {
      const record = await api<GridRecord>(`/api/tables/${table.id}/records`, { method: "POST" });
      setTable((current) => current ? { ...current, records: [...current.records, record] } : current);
    }, "Record added");
  };

  const updateCell = async (recordId: string, fieldId: string, value: unknown) => {
    if (!table) return;
    const tableId = table.id;
    setTable((current) => current ? {
      ...current,
      records: current.records.map((record) => record.id === recordId
        ? { ...record, values: { ...record.values, [fieldId]: value } }
        : record),
    } : current);
    try {
      await api(`/api/tables/${tableId}/records/${recordId}`, {
        method: "PATCH",
        body: JSON.stringify({ fieldId, value }),
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This cell could not be saved.");
      await refreshTable(tableId).catch(() => undefined);
    }
  };

  const chooseView = (view: SavedView) => {
    setActiveViewId(view.id);
    setFilters(view.filters);
    setSort(view.sortFieldId ? { fieldId: view.sortFieldId, direction: view.sortDirection } : null);
  };

  const visibleRecords = useMemo(() => {
    if (!table) return [];
    let result = [...table.records];
    if (search.trim()) {
      const query = search.trim().toLowerCase();
      result = result.filter((record) => table.fields.some((field) =>
        displayValue(record.values[field.id]).toLowerCase().includes(query),
      ));
    }
    for (const filter of filters) {
      if (!filter.value.trim()) continue;
      const needle = filter.value.toLowerCase();
      result = result.filter((record) =>
        displayValue(record.values[filter.fieldId]).toLowerCase().includes(needle),
      );
    }
    if (sort) {
      const field = table.fields.find((item) => item.id === sort.fieldId);
      if (field) {
        result.sort((left, right) => {
          const a = left.values[field.id];
          const b = right.values[field.id];
          const compare = field.type === "number"
            ? Number(a ?? 0) - Number(b ?? 0)
            : displayValue(a).localeCompare(displayValue(b), undefined, { numeric: true, sensitivity: "base" });
          return sort.direction === "asc" ? compare : -compare;
        });
      }
    }
    return result;
  }, [filters, search, sort, table]);

  const toggleSort = (fieldId: string) => {
    setSort((current) => current?.fieldId === fieldId
      ? { fieldId, direction: current.direction === "asc" ? "desc" : "asc" }
      : { fieldId, direction: "asc" });
  };

  const isDeleteModal = modal?.kind.startsWith("delete");

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <i /><i /><i /><i />
          </div>
          <span>fieldnote</span>
          <span className="brand-beta">STUDIO</span>
        </div>

        <div className="workspace-picker-wrap">
          <button
            className={`workspace-picker ${openMenu === "workspace" ? "is-open" : ""}`}
            onClick={() => setOpenMenu(openMenu === "workspace" ? null : "workspace")}
            aria-expanded={openMenu === "workspace"}
          >
            <span className="workspace-avatar">{activeWorkspace?.name.slice(0, 1).toUpperCase() ?? "F"}</span>
            <span className="picker-label">
              <span className="picker-overline">WORKSPACE</span>
              <strong>{activeWorkspace?.name ?? "Your workspace"}</strong>
            </span>
            <span className="chevron">⌄</span>
          </button>
          {openMenu === "workspace" && (
            <div className="popover workspace-popover">
              <div className="popover-heading">Your workspaces</div>
              {workspaces.map((item) => (
                <button key={item.id} className="popover-item" onClick={() => void selectWorkspace(item)}>
                  <span className="mini-avatar">{item.name.slice(0, 1).toUpperCase()}</span>
                  <span>{item.name}</span>
                  {item.id === workspaceId && <span className="selected-check">✓</span>}
                </button>
              ))}
              <button className="popover-item add-item" onClick={() => openModal("createWorkspace")}>
                <span className="plus-chip">＋</span><span>Create workspace</span>
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-label-row">
          <span>YOUR BASES</span>
          <button className="quiet-icon-button" aria-label="Create a base" onClick={() => openModal("createBase")}>＋</button>
        </div>
        <div className="base-list">
          {(activeWorkspace?.bases ?? []).map((item) => (
            <button
              key={item.id}
              className={`base-list-item ${base?.id === item.id ? "base-active" : ""}`}
              onClick={() => {
                setOpenMenu(null);
                void run(async () => {
                  const nextBase = await api<BaseData>(`/api/bases/${item.id}`);
                  if (nextBase.tables[0]) changeRoute(nextBase.id, nextBase.tables[0].id);
                  else setBase(nextBase);
                });
              }}
            >
              <span className="base-symbol" style={{ backgroundColor: item.color }}>▦</span>
              <span className="truncate">{item.name}</span>
              <span className="base-count">{item.tableCount}</span>
            </button>
          ))}
          <button className="base-add-link" onClick={() => openModal("createBase")}>＋ <span>Add a base</span></button>
        </div>

        <div className="sidebar-label-row table-label-row">
          <span>TABLES</span>
          <button className="quiet-icon-button" aria-label="Create a table" disabled={!base} onClick={() => openModal("createTable")}>＋</button>
        </div>
        <div className="table-list">
          {base?.tables.map((item, index) => (
            <div key={item.id} className={`table-list-entry ${table?.id === item.id ? "table-active" : ""}`}>
              <button
                className="table-list-button"
                onClick={() => {
                  setMobileNavOpen(false);
                  changeRoute(base.id, item.id);
                }}
              >
                <span className={`table-color-dot dot-${index % 5}`} />
                <span className="truncate">{item.name}</span>
              </button>
              <button
                className="table-context-trigger"
                aria-label={`Options for ${item.name}`}
                onClick={() => setTableMenuId(tableMenuId === item.id ? "" : item.id)}
              >···</button>
              {tableMenuId === item.id && (
                <div className="popover row-popover">
                  <button className="popover-item" onClick={() => openModal("renameTable", item.id)}>Rename table</button>
                  <button className="popover-item danger-item" onClick={() => openModal("deleteTable", item.id)}>Delete table</button>
                </div>
              )}
            </div>
          ))}
          <button className="base-add-link table-add-link" disabled={!base} onClick={() => openModal("createTable")}>＋ <span>Add a table</span></button>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-tip">
            <span className="tip-sparkle">✳</span>
            <div><strong>A little more organized.</strong><p>Your tables stay right here on this device.</p></div>
          </div>
          <div className="user-chip">
            <span className="user-avatar">A</span>
            <span><strong>Alex Morgan</strong><small>Personal workspace</small></span>
            <span className="user-dots">···</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu-button"
            aria-label="Toggle navigation"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
          >☰</button>
          <div className="breadcrumbs">
            <span className="breadcrumb-home">Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <button className="breadcrumb-current" onClick={() => setOpenMenu(openMenu === "base" ? null : "base")}>
              <span className="breadcrumb-base-mark">▦</span>{base?.name ?? "No base selected"}<span className="chevron">⌄</span>
            </button>
            <span className="breadcrumb-slash">/</span>
            <span className="breadcrumb-table">{table?.name ?? "Choose a table"}</span>
          </div>
          <div className="topbar-actions">
            <span className="local-save-status"><i /> Saved locally</span>
            <button className="avatar-button" aria-label="Account">A</button>
          </div>
          {openMenu === "base" && base && (
            <div className="popover base-popover">
              <div className="popover-heading">Bases in {activeWorkspace?.name}</div>
              {(activeWorkspace?.bases ?? []).map((item) => (
                <button
                  key={item.id}
                  className="popover-item"
                  onClick={() => {
                    setOpenMenu(null);
                    void run(async () => {
                      const next = await api<BaseData>(`/api/bases/${item.id}`);
                      if (next.tables[0]) changeRoute(next.id, next.tables[0].id);
                    });
                  }}
                >
                  <span className="base-symbol small-base-symbol" style={{ backgroundColor: item.color }}>▦</span>
                  <span>{item.name}</span>
                  {item.id === base.id && <span className="selected-check">✓</span>}
                </button>
              ))}
              <div className="popover-divider" />
              <button className="popover-item" onClick={() => openModal("renameBase")}>Rename this base</button>
              <button className="popover-item danger-item" onClick={() => openModal("deleteBase")}>Delete this base</button>
              <button className="popover-item add-item" onClick={() => openModal("createBase")}><span className="plus-chip">＋</span><span>New base</span></button>
            </div>
          )}
        </header>

        <div className="content-area">
          {error && (
            <div className="feedback-banner error-banner" role="alert">
              <span>!</span><p>{error}</p><button aria-label="Dismiss error" onClick={() => setError("")}>×</button>
            </div>
          )}
          {notice && (
            <div className="feedback-banner success-banner" role="status">
              <span>✓</span><p>{notice}</p><button aria-label="Dismiss message" onClick={() => setNotice("")}>×</button>
            </div>
          )}

          {loading && !table ? (
            <div className="loading-panel">
              <div className="loading-mark"><i /><i /><i /><i /></div>
              <div className="skeleton-line skeleton-title" />
              <div className="skeleton-line skeleton-short" />
              <div className="skeleton-grid"><i /><i /><i /><i /><i /><i /><i /><i /></div>
              <p>Opening your workspace…</p>
            </div>
          ) : !base ? (
            <section className="welcome-panel">
              <div className="welcome-art" aria-hidden="true">
                <div className="welcome-art-sheet"><i /><i /><i /><i /><i /><i /></div>
                <div className="welcome-orbit orbit-one" /><div className="welcome-orbit orbit-two" />
                <span className="welcome-sparkle">✳</span>
              </div>
              <p className="eyebrow">YOUR SPACE, YOUR WAY</p>
              <h1>A clear place to<br />get things moving.</h1>
              <p className="welcome-copy">Bring the details together. Start with a base, then shape it into the workflow you need.</p>
              <button className="primary-button" onClick={() => openModal("createBase")}><span>＋</span> Create your first base</button>
              <button className="text-button" onClick={() => openModal("createWorkspace")}>Or start a new workspace</button>
            </section>
          ) : !table ? (
            <section className="empty-table-panel">
              <div className="empty-icon">▦</div>
              <p className="eyebrow">A FRESH PAGE</p>
              <h1>This base is ready for a table.</h1>
              <p>Create a table to start organizing your work.</p>
              <button className="primary-button" onClick={() => openModal("createTable")}><span>＋</span> Create a table</button>
            </section>
          ) : (
            <>
              <section className="base-intro">
                <div className="intro-copy">
                  <div className="intro-kicker"><span className="kicker-dot" /> YOUR TEAM’S WORKSPACE</div>
                  <div className="title-line">
                    <h1>{base.name}</h1>
                    <button className="title-menu-button" aria-label="Base options" onClick={() => setOpenMenu(openMenu === "base" ? null : "base")}>···</button>
                  </div>
                  <p>A calm, connected place to keep the details in view.</p>
                </div>
                <div className="base-summary">
                  <div className="summary-icon">✳</div>
                  <div><strong>{base.tables.length} tables</strong><span>One source of truth</span></div>
                </div>
              </section>

              <section className="table-panel">
                <div className="table-panel-heading">
                  <div className="table-title-lockup">
                    <span className="active-table-icon">▦</span>
                    <h2>{table.name}</h2>
                    <button className="table-title-menu" aria-label="Table options" onClick={() => openModal("renameTable", table.id)}>⌄</button>
                  </div>
                  <div className="table-heading-actions">
                    <button className="secondary-button" onClick={() => openModal("createField")}><span className="button-icon">＋</span> Add field</button>
                    <button className="primary-button compact-button" onClick={addRecord}><span>＋</span> New record</button>
                  </div>
                </div>

                <div className="view-toolbar">
                  <div className="view-tabs">
                    {table.views.map((view) => (
                      <div key={view.id} className={`view-tab-wrap ${activeViewId === view.id ? "view-tab-active" : ""}`}>
                        <button className="view-tab" onClick={() => chooseView(view)}>
                          <span className="view-tab-icon">▦</span>{view.name}
                        </button>
                        {activeViewId === view.id && (
                          <button
                            className="view-options-trigger"
                            aria-label={`Options for ${view.name}`}
                            onClick={() => setTableMenuId(tableMenuId === `view-${view.id}` ? "" : `view-${view.id}`)}
                          >···</button>
                        )}
                        {tableMenuId === `view-${view.id}` && (
                          <div className="popover row-popover">
                            <button className="popover-item" onClick={() => openModal("renameView", view.id)}>Rename view</button>
                            <button className="popover-item danger-item" onClick={() => openModal("deleteView", view.id)}>Delete view</button>
                          </div>
                        )}
                      </div>
                    ))}
                    <button className="new-view-button" aria-label="Create saved view" onClick={() => openModal("createView")}>＋</button>
                  </div>
                  <div className="view-tools">
                    <label className="search-control">
                      <span aria-hidden="true">⌕</span>
                      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find in table" aria-label="Find in table" />
                      {search && <button aria-label="Clear search" onClick={() => setSearch("")}>×</button>}
                    </label>
                    <div className="filter-wrap">
                      <button
                        className={`tool-button ${filters.some((filter) => filter.value) ? "tool-button-active" : ""}`}
                        onClick={() => setOpenMenu(openMenu === "filter" ? null : "filter")}
                      ><span>☷</span> Filter{filters.some((filter) => filter.value) ? <b>{filters.filter((item) => item.value).length}</b> : null}</button>
                      {openMenu === "filter" && (
                        <div className="popover filter-popover">
                          <div className="popover-heading">Filter records</div>
                          {filters.map((filter, index) => (
                            <div className="filter-row" key={`${filter.fieldId}-${index}`}>
                              <select
                                aria-label="Filter field"
                                value={filter.fieldId}
                                onChange={(event) => setFilters((current) => current.map((item, i) =>
                                  i === index ? { ...item, fieldId: event.target.value } : item))}
                              >
                                {table.fields.map((field) => <option key={field.id} value={field.id}>{field.name}</option>)}
                              </select>
                              <input
                                aria-label="Filter value"
                                value={filter.value}
                                onChange={(event) => setFilters((current) => current.map((item, i) =>
                                  i === index ? { ...item, value: event.target.value } : item))}
                                placeholder="contains…"
                              />
                              <button aria-label="Remove filter" onClick={() => setFilters((current) => current.filter((_, i) => i !== index))}>×</button>
                            </div>
                          ))}
                          <button className="filter-add" onClick={() => setFilters((current) => [
                            ...current,
                            { fieldId: table.fields[0]?.id ?? "", value: "" },
                          ])}>＋ Add condition</button>
                          <div className="filter-popover-footer">
                            <button className="text-button" onClick={() => setFilters([])}>Clear all</button>
                            <button className="small-primary" onClick={() => setOpenMenu(null)}>Done</button>
                          </div>
                        </div>
                      )}
                    </div>
                    <button className="tool-button hide-small" onClick={() => openModal("createView")}><span>▤</span> Save view</button>
                  </div>
                </div>

                <div className="grid-scroll">
                  <table className="data-grid">
                    <thead>
                      <tr>
                        <th className="row-number-head"><span>⌗</span></th>
                        {table.fields.map((field) => (
                          <th key={field.id} style={{ minWidth: field.width }}>
                            <div className="column-heading">
                              <button className="column-sort-button" onClick={() => toggleSort(field.id)}>
                                <span className="field-type-glyph">{fieldGlyph(field.type)}</span>
                                <span>{field.name}</span>
                                {sort?.fieldId === field.id && <span className="sort-direction">{sort.direction === "asc" ? "↑" : "↓"}</span>}
                              </button>
                              <button className="field-menu-trigger" aria-label={`Options for ${field.name}`} onClick={() => setFieldMenuId(fieldMenuId === field.id ? "" : field.id)}>⌄</button>
                              {fieldMenuId === field.id && (
                                <div className="popover row-popover field-popover">
                                  <button className="popover-item" onClick={() => openModal("renameField", field.id)}>Edit field</button>
                                  <button className="popover-item danger-item" onClick={() => openModal("deleteField", field.id)}>Delete field</button>
                                </div>
                              )}
                            </div>
                          </th>
                        ))}
                        <th className="add-column-head">
                          <button aria-label="Add field" onClick={() => openModal("createField")}>＋</button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRecords.map((record, rowIndex) => (
                        <tr key={record.id}>
                          <td className="row-number-cell">
                            <span>{String(rowIndex + 1).padStart(2, "0")}</span>
                            <button aria-label={`Delete record ${rowIndex + 1}`} onClick={() => openModal("deleteRecord", record.id)}>×</button>
                          </td>
                          {table.fields.map((field) => (
                            <td key={field.id} style={{ minWidth: field.width }}>
                              <CellEditor
                                field={field}
                                value={record.values[field.id]}
                                onSave={(value) => void updateCell(record.id, field.id, value)}
                              />
                            </td>
                          ))}
                          <td className="grid-empty-cell" />
                        </tr>
                      ))}
                      {visibleRecords.length === 0 && (
                        <tr>
                          <td className="empty-grid-cell" colSpan={table.fields.length + 2}>
                            <div className="empty-grid-state">
                              <span className="empty-grid-icon">{search || filters.some((item) => item.value) ? "⌕" : "✳"}</span>
                              <strong>{search || filters.some((item) => item.value) ? "No records match" : "A good place to begin"}</strong>
                              <span>{search || filters.some((item) => item.value) ? "Try changing the search or clearing a filter." : "Add a record and your table will start to take shape."}</span>
                              {!search && !filters.some((item) => item.value) && <button className="text-button" onClick={addRecord}>＋ Add your first record</button>}
                              {(search || filters.some((item) => item.value)) && <button className="text-button" onClick={() => { setSearch(""); setFilters([]); }}>Clear search & filters</button>}
                            </div>
                          </td>
                        </tr>
                      )}
                      <tr className="new-record-row">
                        <td><button className="inline-add-record" onClick={addRecord}>＋</button></td>
                        <td colSpan={table.fields.length + 1}><button className="add-record-label" onClick={addRecord}>Add a record</button></td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <footer className="grid-footer">
                  <span>{visibleRecords.length} {visibleRecords.length === 1 ? "record" : "records"}{visibleRecords.length !== table.records.length ? ` · ${table.records.length} total` : ""}</span>
                  <span className="grid-footer-note">{saving ? <><i className="saving-dot" /> Saving…</> : "All changes saved"}</span>
                </footer>
              </section>
              <div className="bottom-note"><span>✦</span> A little structure makes room for better ideas.</div>
            </>
          )}
        </div>
      </main>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setModal(null);
        }}>
          <form className="dialog-card" onSubmit={(event) => void handleModalSubmit(event)}>
            <button type="button" className="dialog-close" aria-label="Close dialog" onClick={() => setModal(null)}>×</button>
            <div className={`dialog-symbol ${isDeleteModal ? "dialog-symbol-danger" : ""}`}>{isDeleteModal ? "!" : modal.kind.includes("Field") ? "Aa" : modal.kind.includes("View") ? "▤" : "✳"}</div>
            <p className="dialog-eyebrow">{isDeleteModal ? "ARE YOU SURE?" : "MAKE IT YOURS"}</p>
            <h2>{modalTitle(modal.kind)}</h2>
            <p className="dialog-description">{modalDescription(modal.kind, table?.name, base?.name)}</p>
            {!isDeleteModal && modal.kind !== "createView" && (
              <label className="dialog-label">
                {modal.kind.includes("Field") ? "Field name" : modal.kind.includes("Table") ? "Table name" : modal.kind.includes("Workspace") ? "Workspace name" : modal.kind.includes("Base") ? "Base name" : "View name"}
                <input autoFocus value={modalName} onChange={(event) => setModalName(event.target.value)} required maxLength={80} placeholder="Give it a name" />
              </label>
            )}
            {modal.kind === "createView" && (
              <label className="dialog-label">View name
                <input autoFocus value={modalName} onChange={(event) => setModalName(event.target.value)} required maxLength={60} placeholder="e.g. Needs attention" />
              </label>
            )}
            {(modal.kind === "createField" || modal.kind === "renameField") && (
              <>
                <label className="dialog-label">Field type
                  <select value={modalType} onChange={(event) => setModalType(event.target.value as FieldType)}>
                    <option value="text">Single line text</option>
                    <option value="number">Number</option>
                    <option value="singleSelect">Single select</option>
                    <option value="date">Date</option>
                    <option value="checkbox">Checkbox</option>
                  </select>
                </label>
                {modalType === "singleSelect" && (
                  <label className="dialog-label">Options <span className="label-hint">Separate each option with a comma</span>
                    <input value={modalOptions} onChange={(event) => setModalOptions(event.target.value)} placeholder="Ready, In progress, Done" />
                  </label>
                )}
              </>
            )}
            <div className="dialog-actions">
              <button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancel</button>
              <button
                type="submit"
                className={isDeleteModal ? "danger-button" : "primary-button"}
                disabled={saving || (!isDeleteModal && !modalName.trim())}
              >{saving ? "Working…" : modalActionLabel(modal.kind)}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function CellEditor({ field, value, onSave }: {
  field: Field;
  value: unknown;
  onSave: (value: unknown) => void;
}) {
  const [draft, setDraft] = useState(displayValue(value));
  const [editing, setEditing] = useState(false);

  if (field.type === "checkbox") {
    return (
      <label className="checkbox-cell">
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onSave(event.target.checked)} aria-label={field.name} />
        <span className="custom-checkbox">{Boolean(value) ? "✓" : ""}</span>
        <span className="sr-only">{field.name}</span>
      </label>
    );
  }
  if (field.type === "singleSelect") {
    return (
      <div className="cell-select-wrap">
        <select
          className="cell-select"
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onSave(event.target.value)}
          aria-label={field.name}
        >
          <option value="">—</option>
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        {value ? <span className={`select-pill ${statusClass(String(value))}`}>{String(value)}</span> : null}
      </div>
    );
  }
  if (field.type === "date") {
    return (
      <input
        className="cell-input date-cell-input"
        type="date"
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onSave(event.target.value)}
        aria-label={field.name}
      />
    );
  }
  return (
    <input
      className={`cell-input ${field.type === "number" ? "number-cell-input" : ""}`}
      type={field.type === "number" ? "number" : "text"}
      value={editing ? draft : displayValue(value)}
      onFocus={() => {
        setDraft(displayValue(value));
        setEditing(true);
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== displayValue(value)) {
          onSave(field.type === "number" ? (draft === "" ? null : Number(draft)) : draft);
        }
        setEditing(false);
      }}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      aria-label={field.name}
      placeholder={field.type === "text" ? " " : ""}
    />
  );
}

function statusClass(value: string) {
  const normalized = value.toLowerCase();
  if (normalized.includes("done") || normalized.includes("complete") || normalized.includes("active")) return "pill-green";
  if (normalized.includes("progress") || normalized.includes("review") || normalized.includes("planned")) return "pill-amber";
  if (normalized.includes("blocked") || normalized.includes("high") || normalized.includes("urgent")) return "pill-coral";
  if (normalized.includes("low") || normalized.includes("draft")) return "pill-slate";
  return "pill-blue";
}

function modalTitle(kind: ModalKind) {
  const titles: Record<ModalKind, string> = {
    createWorkspace: "Start a new workspace",
    createBase: "Create a new base",
    renameBase: "Rename this base",
    deleteBase: "Delete this base?",
    createTable: "Add a table",
    renameTable: "Rename this table",
    deleteTable: "Delete this table?",
    createField: "Add a field",
    renameField: "Edit this field",
    deleteField: "Delete this field?",
    createView: "Save this view",
    renameView: "Rename this view",
    deleteView: "Delete this view?",
    deleteRecord: "Remove this record?",
  };
  return titles[kind];
}

function modalDescription(kind: ModalKind, tableName?: string, baseName?: string) {
  const descriptions: Record<ModalKind, string> = {
    createWorkspace: "A fresh workspace for a different team or part of your life.",
    createBase: "A home for a related set of tables and ideas.",
    renameBase: `Give ${baseName ?? "this base"} a name that feels right.`,
    deleteBase: "Its tables and records will be permanently removed from this local database.",
    createTable: "Tables are where your records and fields come together.",
    renameTable: `Change the name of ${tableName ?? "this table"}.`,
    deleteTable: "This table and all of its records will be permanently removed.",
    createField: "Choose what kind of information this column should hold.",
    renameField: "Update the field name or change how its values are stored.",
    deleteField: "This field and its values will be removed from every record.",
    createView: "Save the current filters and sort so you can return to this arrangement.",
    renameView: "Give this saved arrangement a more memorable name.",
    deleteView: "This saved arrangement will be removed. Your table data stays as it is.",
    deleteRecord: "This record will be permanently removed from the table.",
  };
  return descriptions[kind];
}

function modalActionLabel(kind: ModalKind) {
  if (kind.startsWith("delete")) return kind === "deleteRecord" ? "Delete record" : "Delete";
  if (kind.startsWith("rename")) return "Save changes";
  if (kind === "createWorkspace") return "Create workspace";
  if (kind === "createBase") return "Create base";
  if (kind === "createTable") return "Create table";
  if (kind === "createField") return "Add field";
  return "Save view";
}
