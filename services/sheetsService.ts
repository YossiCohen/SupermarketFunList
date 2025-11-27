
import { Product, ShoppingItem, AppSettings, ShoppingListMetadata, ItemStatus, CategoryDef } from "../types";

// --- Categories ---
export const fetchCategories = async (settings: AppSettings): Promise<CategoryDef[]> => {
  if (!settings.scriptUrl) return [];
  try {
    const response = await fetch(`${settings.scriptUrl.trim()}?action=getCategories`);
    const json = await response.json();
    return json.status === 'success' ? json.data : [];
  } catch (e) {
    return [];
  }
};

export const saveCategoryToSheet = async (settings: AppSettings, category: CategoryDef): Promise<boolean> => {
    if (!settings.scriptUrl) return false;
    try {
        await fetch(settings.scriptUrl.trim(), {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action: 'saveCategory', category })
        });
        return true;
    } catch(e) { return false; }
};

export const deleteCategoryFromSheet = async (settings: AppSettings, id: string): Promise<boolean> => {
    if (!settings.scriptUrl) return false;
    try {
        await fetch(`${settings.scriptUrl.trim()}?action=deleteCategory&id=${id}`);
        return true;
    } catch(e) { return false; }
};

// --- Products ---

export const fetchProducts = async (settings: AppSettings): Promise<Product[]> => {
  if (!settings.scriptUrl) return [];
  try {
    const response = await fetch(`${settings.scriptUrl.trim()}?action=getProducts`);
    const json = await response.json();
    return json.status === 'success' ? json.data : [];
  } catch (e) {
    console.error("Fetch Products Error", e);
    return [];
  }
};

export const saveProductToSheet = async (settings: AppSettings, product: Product): Promise<boolean> => {
  if (!settings.scriptUrl) return false;
  try {
    await fetch(settings.scriptUrl.trim(), {
      method: 'POST',
      mode: 'no-cors', 
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'saveProduct', product: product })
    });
    return true;
  } catch (e) {
    console.error("Save Product Error", e);
    return false;
  }
};

export const deleteProductFromSheet = async (settings: AppSettings, productId: string): Promise<boolean> => {
    if (!settings.scriptUrl) return false;
    try {
        await fetch(`${settings.scriptUrl.trim()}?action=deleteProduct&id=${productId}`);
        return true;
    } catch (e) {
        return false;
    }
};

// --- Lists Management ---

export const fetchLists = async (settings: AppSettings): Promise<ShoppingListMetadata[]> => {
  if (!settings.scriptUrl) return [];
  try {
    const response = await fetch(`${settings.scriptUrl.trim()}?action=getLists`);
    const json = await response.json();
    return json.status === 'success' ? json.data : [];
  } catch (e) {
    return [];
  }
};

export const createListInSheet = async (settings: AppSettings, name: string): Promise<ShoppingListMetadata | null> => {
  if (!settings.scriptUrl) return null;
  try {
    const response = await fetch(`${settings.scriptUrl.trim()}?action=createList&name=${encodeURIComponent(name)}`);
    const json = await response.json();
    return json.status === 'success' ? json.data : null;
  } catch (e) {
    return null;
  }
};

export const deleteListInSheet = async (settings: AppSettings, listId: string): Promise<boolean> => {
   if (!settings.scriptUrl) return false;
  try {
    await fetch(`${settings.scriptUrl.trim()}?action=deleteList&listId=${listId}`);
    return true;
  } catch (e) {
    return false;
  }
};

export const renameListInSheet = async (settings: AppSettings, listId: string, name: string): Promise<boolean> => {
    if (!settings.scriptUrl) return false;
    try {
        await fetch(`${settings.scriptUrl.trim()}?action=renameList&listId=${listId}&name=${encodeURIComponent(name)}`);
        return true;
    } catch (e) { return false; }
};

// --- Shopping List Items ---

export const fetchShoppingList = async (settings: AppSettings, listId: string): Promise<ShoppingItem[]> => {
  if (!settings.scriptUrl) return [];
  try {
    const response = await fetch(`${settings.scriptUrl.trim()}?action=getShoppingList&listId=${listId}`);
    const json = await response.json();
    if (json.status === 'success') {
        return json.data.map((item: any) => ({
            ...item,
            status: item.status || ItemStatus.PENDING,
            notes: item.notes || ''
        }));
    }
    return [];
  } catch (e) {
    console.error("Fetch List Error", e);
    return [];
  }
};

export const saveShoppingListToSheet = async (settings: AppSettings, listId: string, items: ShoppingItem[]): Promise<boolean> => {
  if (!settings.scriptUrl) return false;
  try {
    await fetch(settings.scriptUrl.trim(), {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: 'saveShoppingList',
        listId: listId,
        items: items.map(i => ({ 
            id: i.id, 
            quantity: i.quantity, 
            unit: i.unit, 
            status: i.status,
            notes: i.notes || ''
        }))
      })
    });
    return true;
  } catch (e) {
    return false;
  }
};

export const setupSpreadsheet = async (url: string): Promise<{ success: boolean; message: string }> => {
  try {
    const cleanUrl = url.trim();
    if (!cleanUrl) return { success: false, message: 'נא להזין כתובת URL' };

    const response = await fetch(`${cleanUrl}?action=setup`);
    const json = await response.json();
    
    if (json.status === 'success') {
      return { success: true, message: 'החיבור הצליח והגליונות נוצרו בהצלחה!' };
    } else {
      return { success: false, message: json.message || 'שגיאה בהגדרת הגליונות' };
    }
  } catch (e) {
    return { success: false, message: 'שגיאת תקשורת: וודא שהקישור נכון ושהרשאות הגישה מוגדרות כ-Anyone' };
  }
};
