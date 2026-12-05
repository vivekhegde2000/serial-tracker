import { useMemo, useState } from "react";
import { useItems } from "./hooks/useItems";
import { useIsMobile } from "./hooks/useMediaQuery";
import { useVirtualKeyboardOpen } from "./hooks/useVirtualKeyboardOpen";
import { AccountMenu } from "./components/AccountMenu";
import { ItemRowsForm } from "./components/ItemRowsForm";
import { LocationList } from "./components/LocationList";
import { LocationDetailView } from "./components/LocationDetailView";
import { SearchBar } from "./components/SearchBar";
import { ExportButton } from "./components/ExportButton";
import { ExportToSheetButton } from "./components/ExportToSheetButton";
import { ExportSheet } from "./components/ExportSheet";
import { MobileActionBar } from "./components/MobileActionBar";
import { Dialog } from "./components/Dialog";
import { PencilIcon, PlusIcon, TagIcon, TrashIcon } from "./components/icons";
import { groupItemsByLocation } from "./utils/location";
import { plural } from "./utils/text";
import type { ItemRowInput } from "./types/item";
import "./App.css";

interface LocationTarget {
  location: string;
}

function App() {
  const { items, isLoading, findBySerialNumber, saveLocationRows, deleteLocation } = useItems();
  // Phones get a bottom action bar and bottom-sheet dialogs; wider screens
  // keep the actions in the header and toolbar.
  const isMobile = useIsMobile();
  const keyboardOpen = useVirtualKeyboardOpen();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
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
    setViewTarget(null);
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

  const searchActive = search.trim() !== "";
  let emptyMessage: string;
  if (searchActive) emptyMessage = `No items match “${search.trim()}”.`;
  else if (isMobile) emptyMessage = "No items yet. Tap Add items below to get started.";
  else emptyMessage = "No items yet. Use Add items to get started.";

  return (
    <div className={isMobile ? "app app-mobile" : "app"}>
      <header className="app-header">
        <div className="brand">
          <span className="brand-icon">
            <TagIcon />
          </span>
          <h1>Item Serial Tracker</h1>
        </div>
        <div className="header-actions">
          {!isMobile && (
            <button type="button" className="add-item-button" onClick={openAdd}>
              <PlusIcon />
              Add items
            </button>
          )}
          <AccountMenu />
        </div>
      </header>

      <section className="toolbar-card">
        <SearchBar value={search} onChange={setSearch} />
        {!isMobile && (
          <div className="toolbar-exports">
            <ExportButton filteredItems={filteredItems} allItems={items} />
            <ExportToSheetButton filteredItems={filteredItems} allItems={items} />
          </div>
        )}
      </section>

      <section className="list-card">
        <div className="list-card-header">
          <div className="list-card-heading">
            <h2>Locations</h2>
            <span className="count-badge">{groups.length}</span>
          </div>
          <span className="list-card-subtitle text-muted">
            {searchActive
              ? `${filteredItems.length} of ${plural(items.length, "item")}`
              : `${plural(filteredItems.length, "item")} total`}
          </span>
        </div>
        {isLoading ? (
          <p className="loading-state">Loading...</p>
        ) : (
          <LocationList
            groups={groups}
            emptyMessage={emptyMessage}
            onView={openView}
            onEdit={openEdit}
            onDelete={openDelete}
          />
        )}
      </section>

      <footer className="app-footer">
        <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy policy</a>
      </footer>

      {isMobile && (
        <MobileActionBar
          onAdd={openAdd}
          onExport={() => setExportOpen(true)}
          exportDisabled={items.length === 0}
          hidden={keyboardOpen}
        />
      )}

      {addOpen && (
        <ItemRowsForm
          title="Add items"
          mode="add"
          onSubmit={handleAddSubmit}
          onCancel={closeAdd}
          checkDuplicate={findBySerialNumber}
        />
      )}

      {editTarget && (
        <ItemRowsForm
          key={editTarget.location}
          title={editTarget.location ? `Edit ${editTarget.location}` : "Edit items"}
          mode="edit"
          initialLocation={editTarget.location}
          initialItems={editItems}
          onSubmit={handleEditSubmit}
          onCancel={closeEdit}
          checkDuplicate={findBySerialNumber}
        />
      )}

      {viewTarget && (
        <Dialog
          title={viewTarget.location || "No location"}
          onClose={closeView}
          wide
          footer={
            <div className="dialog-actions">
              <button type="button" className="secondary danger-text" onClick={() => openDelete(viewTarget.location)}>
                <TrashIcon width={16} height={16} />
                Delete
              </button>
              <button type="button" onClick={() => openEdit(viewTarget.location)}>
                <PencilIcon width={16} height={16} />
                Edit
              </button>
            </div>
          }
        >
          <LocationDetailView items={viewItems} />
        </Dialog>
      )}

      {deleteTarget && (
        <Dialog
          title="Delete location"
          onClose={closeDelete}
          footer={
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={closeDelete}>
                Cancel
              </button>
              <button type="button" className="danger" onClick={confirmDelete}>
                Delete
              </button>
            </div>
          }
        >
          <p className="delete-confirm-text">
            Delete <strong>{deleteTarget.location || "items with no location"}</strong> and its{" "}
            {plural(deleteCount, "item")}? This can&apos;t be undone.
          </p>
        </Dialog>
      )}

      {exportOpen && (
        <ExportSheet filteredItems={filteredItems} allItems={items} onClose={() => setExportOpen(false)} />
      )}
    </div>
  );
}

export default App;
