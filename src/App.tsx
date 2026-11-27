import { useMemo, useState } from "react";
import { useItems } from "./hooks/useItems";
import { AccountMenu } from "./components/AccountMenu";
import { ItemRowsForm } from "./components/ItemRowsForm";
import { LocationList } from "./components/LocationList";
import { LocationDetailView } from "./components/LocationDetailView";
import { SearchBar } from "./components/SearchBar";
import { ExportButton } from "./components/ExportButton";
import { ExportToSheetButton } from "./components/ExportToSheetButton";
import { Dialog } from "./components/Dialog";
import { PlusIcon, TagIcon } from "./components/icons";
import { groupItemsByLocation } from "./utils/location";
import type { ItemRowInput } from "./types/item";
import "./App.css";

interface LocationTarget {
  location: string;
}

function App() {
  const { items, isLoading, findBySerialNumber, saveLocationRows, deleteLocation } = useItems();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<LocationTarget | null>(null);
  const [viewTarget, setViewTarget] = useState<LocationTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LocationTarget | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.itemName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.serialNumber.toLowerCase().includes(q),
    );
  }, [items, search]);

  const groups = useMemo(() => groupItemsByLocation(filteredItems), [filteredItems]);

  const editItems = useMemo(
    () => (editTarget ? items.filter((item) => item.location === editTarget.location) : []),
    [items, editTarget],
  );
  const viewItems = useMemo(
    () => (viewTarget ? items.filter((item) => item.location === viewTarget.location) : []),
    [items, viewTarget],
  );
  const deleteCount = useMemo(
    () => (deleteTarget ? items.filter((item) => item.location === deleteTarget.location).length : 0),
    [items, deleteTarget],
  );

  function openAdd() {
    setAddOpen(true);
  }
  function closeAdd() {
    setAddOpen(false);
  }

  function openView(location: string) {
    setViewTarget({ location });
  }
  function closeView() {
    setViewTarget(null);
  }

  function openEdit(location: string) {
    setViewTarget(null);
    setEditTarget({ location });
  }
  function closeEdit() {
    setEditTarget(null);
  }

  function openDelete(location: string) {
    setDeleteTarget({ location });
  }
  function closeDelete() {
    setDeleteTarget(null);
  }

  async function handleAddSubmit(location: string, rows: ItemRowInput[]) {
    await saveLocationRows(location, rows, []);
    closeAdd();
  }

  async function handleEditSubmit(location: string, rows: ItemRowInput[], removedIds: string[]) {
    await saveLocationRows(location, rows, removedIds);
    closeEdit();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteLocation(deleteTarget.location);
    closeDelete();
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-icon">
            <TagIcon />
          </span>
          <div>
            <h1>Item Serial Tracker</h1>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="add-item-button" onClick={openAdd}>
            <PlusIcon />
            Add items
          </button>
          <AccountMenu />
        </div>
      </header>

      <section className="toolbar-card">
        <SearchBar value={search} onChange={setSearch} />
        <div className="toolbar-exports">
          <ExportButton filteredItems={filteredItems} allItems={items} />
          <ExportToSheetButton items={filteredItems} />
        </div>
      </section>

      <section className="list-card">
        <div className="list-card-header">
          <div className="list-card-heading">
            <h2>Locations</h2>
            <span className="count-badge">{groups.length}</span>
          </div>
          <span className="list-card-subtitle text-muted">
            {filteredItems.length} item{filteredItems.length === 1 ? "" : "s"} total
          </span>
        </div>
        {isLoading ? (
          <p className="loading-state">Loading...</p>
        ) : (
          <LocationList groups={groups} onView={openView} onEdit={openEdit} onDelete={openDelete} />
        )}
      </section>

      <footer className="app-footer">
        <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy policy</a>
      </footer>

      {addOpen && (
        <Dialog title="Add items" onClose={closeAdd} wide>
          <ItemRowsForm
            mode="add"
            onSubmit={handleAddSubmit}
            onCancel={closeAdd}
            checkDuplicate={findBySerialNumber}
          />
        </Dialog>
      )}

      {editTarget && (
        <Dialog
          title={editTarget.location ? `Edit ${editTarget.location}` : "Edit items"}
          onClose={closeEdit}
          wide
        >
          <ItemRowsForm
            key={editTarget.location}
            mode="edit"
            initialLocation={editTarget.location}
            initialItems={editItems}
            onSubmit={handleEditSubmit}
            onCancel={closeEdit}
            checkDuplicate={findBySerialNumber}
          />
        </Dialog>
      )}

      {viewTarget && (
        <Dialog title={viewTarget.location || "No location"} onClose={closeView} wide>
          <LocationDetailView items={viewItems} onEditRequest={() => openEdit(viewTarget.location)} />
        </Dialog>
      )}

      {deleteTarget && (
        <Dialog title="Delete location" onClose={closeDelete}>
          <p className="delete-confirm-text">
            Delete <strong>{deleteTarget.location || "items with no location"}</strong> and its{" "}
            {deleteCount} item{deleteCount === 1 ? "" : "s"}? This can&apos;t be undone.
          </p>
          <div className="form-actions">
            <button type="button" className="danger" onClick={confirmDelete}>
              Delete
            </button>
            <button type="button" className="secondary" onClick={closeDelete}>
              Cancel
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default App;
