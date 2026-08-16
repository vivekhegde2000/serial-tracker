import { useMemo, useState } from "react";
import { useItems } from "./hooks/useItems";
import { ItemForm } from "./components/ItemForm";
import { ItemTable } from "./components/ItemTable";
import { SearchBar } from "./components/SearchBar";
import { ExportButton } from "./components/ExportButton";
import { Dialog } from "./components/Dialog";
import { PlusIcon, TagIcon } from "./components/icons";
import type { Item } from "./types/item";
import "./App.css";

function App() {
  const {
    items,
    isLoading,
    findBySerialNumber,
    addItem,
    updateItem,
    deleteItem,
  } = useItems();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.itemName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q),
    );
  }, [items, search]);

  function openAddForm() {
    setEditingItem(null);
    setFormOpen(true);
  }

  function openEditForm(item: Item) {
    setEditingItem(item);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingItem(null);
  }

  async function handleSubmit(input: {
    itemName: string;
    serialNumber: string;
    location: string;
  }) {
    if (editingItem) {
      await updateItem(editingItem.id, input);
    } else {
      await addItem(input);
    }
    closeForm();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteItem(deleteTarget.id);
    setDeleteTarget(null);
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
        <button type="button" className="add-item-button" onClick={openAddForm}>
          <PlusIcon />
          Add item
        </button>
      </header>

      <section className="toolbar-card">
        <SearchBar value={search} onChange={setSearch} />
        <ExportButton filteredItems={filteredItems} allItems={items} />
      </section>

      <section className="list-card">
        <div className="list-card-header">
          <h2>Items</h2>
          <span className="count-badge">{filteredItems.length}</span>
        </div>
        {isLoading ? (
          <p className="loading-state">Loading...</p>
        ) : (
          <ItemTable
            items={filteredItems}
            onEdit={openEditForm}
            onDelete={setDeleteTarget}
          />
        )}
      </section>

      {formOpen && (
        <Dialog
          title={editingItem ? "Edit item" : "Add item"}
          onClose={closeForm}
        >
          <ItemForm
            key={editingItem?.id ?? "new"}
            initialItem={editingItem ?? undefined}
            onSubmit={handleSubmit}
            onCancel={closeForm}
            checkDuplicate={findBySerialNumber}
          />
        </Dialog>
      )}

      {deleteTarget && (
        <Dialog title="Delete item" onClose={() => setDeleteTarget(null)}>
          <p className="delete-confirm-text">
            Delete <strong>{deleteTarget.itemName}</strong> (serial{" "}
            {deleteTarget.serialNumber})? This can&apos;t be undone.
          </p>
          <div className="form-actions">
            <button type="button" className="danger" onClick={confirmDelete}>
              Delete
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default App;
