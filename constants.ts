
import { CategoryDef, UnitType } from './types';

export const UNIT_TYPES: UnitType[] = ['יחידות', 'ק"ג', 'גרם', 'חבילה', 'ליטר'];

// Default Categories for initial setup
export const DEFAULT_CATEGORIES_LIST: CategoryDef[] = [
  { id: 'veg', name: 'פירות וירקות', color: 'text-green-500', icon: '🥦', isSystem: true },
  { id: 'dairy', name: 'מוצרי חלב וביצים', color: 'text-blue-500', icon: '🧀', isSystem: true },
  { id: 'meat', name: 'בשר ודגים', color: 'text-red-500', icon: '🥩', isSystem: true },
  { id: 'bread', name: 'לחמים ומאפים', color: 'text-amber-500', icon: '🍞', isSystem: true },
  { id: 'snacks', name: 'חטיפים ומתוקים', color: 'text-purple-500', icon: '🍫', isSystem: true },
  { id: 'cleaning', name: 'מוצרי ניקוי', color: 'text-cyan-500', icon: '🧼', isSystem: true },
  { id: 'hygiene', name: 'היגיינה ופארם', color: 'text-pink-500', icon: '🧴', isSystem: true },
  { id: 'frozen', name: 'קפואים', color: 'text-sky-500', icon: '❄️', isSystem: true },
  { id: 'drinks', name: 'משקאות', color: 'text-orange-500', icon: '🥤', isSystem: true },
  { id: 'pantry', name: 'מזווה ושימורים', color: 'text-yellow-500', icon: '🥫', isSystem: true },
  { id: 'baking', name: 'מוצרי אפייה', color: 'text-indigo-500', icon: '🧁', isSystem: true },
  { id: 'other', name: 'כללי', color: 'text-gray-500', icon: '📦', isSystem: true },
];

export const GAS_SCRIPT_TEMPLATE = `
// Updated ShopSmart AI Script
// Copy this entirely to Google Apps Script

function doGet(e) {
  const action = e.parameter.action;
  
  try {
    if (action === 'setup') return setupSheets();
    if (action === 'getCategories') return getCategories();
    if (action === 'getProducts') return getProducts();
    if (action === 'getLists') return getLists();
    if (action === 'getShoppingList') return getShoppingList(e.parameter.listId);
    if (action === 'createList') return createList(e.parameter.name);
    if (action === 'deleteList') return deleteList(e.parameter.listId);
    if (action === 'renameList') return renameList(e.parameter.listId, e.parameter.name);
    if (action === 'deleteProduct') return deleteProduct(e.parameter.id);
    if (action === 'deleteCategory') return deleteCategory(e.parameter.id);
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  }
  
  return jsonResponse({ status: 'error', message: 'Unknown action' });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;

    if (action === 'saveProduct') return saveProduct(data.product);
    if (action === 'saveShoppingList') return saveShoppingList(data.listId, data.items);
    if (action === 'saveCategory') return saveCategory(data.category);
    
    return jsonResponse({ status: 'error', message: 'Unknown action' });
  } catch (err) {
     return jsonResponse({ status: 'error', message: err.toString() });
  }
}

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Products
  let pSheet = ss.getSheetByName('Products');
  if (!pSheet) {
    pSheet = ss.insertSheet('Products');
    pSheet.appendRow(['ID', 'Name', 'Category', 'MinPrice', 'MaxPrice', 'DefaultUnit', 'LastUpdated']);
  }

  // 2. Lists Metadata
  let mSheet = ss.getSheetByName('ListsMetadata');
  if (!mSheet) {
    mSheet = ss.insertSheet('ListsMetadata');
    mSheet.appendRow(['ID', 'Name', 'CreatedAt']);
    mSheet.appendRow(['default', 'רשימה ראשית', new Date()]);
  }
  
  // 3. Categories
  let cSheet = ss.getSheetByName('Categories');
  if (!cSheet) {
    cSheet = ss.insertSheet('Categories');
    cSheet.appendRow(['ID', 'Name', 'Color', 'Icon', 'IsSystem']);
    // Seed defaults
    const defaults = ${JSON.stringify(DEFAULT_CATEGORIES_LIST)};
    defaults.forEach(d => {
       cSheet.appendRow([d.id, d.name, d.color, d.icon, d.isSystem || false]);
    });
  }

  ensureListSheet('default');
  return jsonResponse({ status: 'success', message: 'Sheets setup complete' });
}

function ensureListSheet(listId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = 'SHPLST_' + listId;
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(['ID', 'Quantity', 'Unit', 'Status', 'DateAdded', 'Notes']);
  }
  return sheet;
}

// --- Categories ---
function getCategories() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Categories');
  if (!sheet) return jsonResponse({ status: 'success', data: [] });
  const data = sheet.getDataRange().getValues();
  const cats = [];
  for (let i = 1; i < data.length; i++) {
    cats.push({
      id: String(data[i][0]),
      name: data[i][1],
      color: data[i][2],
      icon: data[i][3],
      isSystem: Boolean(data[i][4])
    });
  }
  return jsonResponse({ status: 'success', data: cats });
}

function saveCategory(cat) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Categories');
  const data = sheet.getDataRange().getValues();
  let rowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(cat.id)) {
      rowIndex = i + 1;
      break;
    }
  }
  const rowData = [cat.id, cat.name, cat.color, cat.icon, cat.isSystem || false];
  if (rowIndex > 0) sheet.getRange(rowIndex, 1, 1, 5).setValues([rowData]);
  else sheet.appendRow(rowData);
  return jsonResponse({ status: 'success' });
}

function deleteCategory(id) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Categories');
  const data = sheet.getDataRange().getValues();
  
  // Find category name to match in products
  let catName = '';
  let rowToDelete = -1;
  
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
       catName = data[i][1];
       rowToDelete = i + 1;
       break;
    }
  }
  
  if (rowToDelete > -1) {
     sheet.deleteRow(rowToDelete);
     // Update products: Move items to 'כללי'
     const pSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Products');
     if (pSheet) {
       const pData = pSheet.getDataRange().getValues();
       for (let i = 1; i < pData.length; i++) {
           if (pData[i][2] === catName) {
               pSheet.getRange(i+1, 3).setValue('כללי');
           }
       }
     }
     return jsonResponse({ status: 'success' });
  }
  return jsonResponse({ status: 'error', message: 'Not found' });
}

// --- Products ---
function getProducts() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Products');
  if (!sheet) return jsonResponse({ status: 'error', message: 'Sheet missing' });
  
  const data = sheet.getDataRange().getValues();
  const products = [];
  
  for (let i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    products.push({
      id: String(data[i][0]),
      name: data[i][1],
      category: data[i][2],
      minPrice: Number(data[i][3]),
      maxPrice: Number(data[i][4]),
      defaultUnit: data[i][5] || 'יחידות',
      lastUpdated: data[i][6]
    });
  }
  return jsonResponse({ status: 'success', data: products });
}

function saveProduct(product) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Products');
  const data = sheet.getDataRange().getValues();
  let rowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(product.id)) {
      rowIndex = i + 1;
      break;
    }
  }
  const rowData = [
    product.id,
    product.name,
    product.category,
    product.minPrice,
    product.maxPrice,
    product.defaultUnit || 'יחידות',
    product.lastUpdated
  ];
  if (rowIndex > 0) sheet.getRange(rowIndex, 1, 1, 7).setValues([rowData]);
  else sheet.appendRow(rowData);
  return jsonResponse({ status: 'success', data: product });
}

function deleteProduct(id) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Products');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.deleteRow(i + 1);
      return jsonResponse({ status: 'success' });
    }
  }
  return jsonResponse({ status: 'error', message: 'Product not found' });
}

// --- Lists ---
function getLists() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ListsMetadata');
  if (!sheet) return jsonResponse({ status: 'success', data: [] });
  const data = sheet.getDataRange().getValues();
  const lists = [];
  for (let i = 1; i < data.length; i++) {
    lists.push({
      id: String(data[i][0]),
      name: data[i][1],
      createdAt: data[i][2]
    });
  }
  return jsonResponse({ status: 'success', data: lists });
}

function createList(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ListsMetadata');
  const id = 'list_' + new Date().getTime();
  sheet.appendRow([id, name, new Date()]);
  ensureListSheet(id);
  return jsonResponse({ status: 'success', data: { id, name } });
}

function renameList(listId, name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ListsMetadata');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(listId)) {
      sheet.getRange(i+1, 2).setValue(name);
      return jsonResponse({ status: 'success' });
    }
  }
  return jsonResponse({ status: 'error' });
}

function deleteList(listId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const mSheet = ss.getSheetByName('ListsMetadata');
  const data = mSheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(listId)) {
      mSheet.deleteRow(i + 1);
      break;
    }
  }
  const listSheet = ss.getSheetByName('SHPLST_' + listId);
  if (listSheet) ss.deleteSheet(listSheet);
  return jsonResponse({ status: 'success' });
}

function getShoppingList(listId) {
  if (!listId) listId = 'default';
  const sheetName = 'SHPLST_' + listId;
  const sSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  const pSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Products');
  
  if (!sSheet || !pSheet) return jsonResponse({ status: 'success', data: [] });

  const listData = sSheet.getDataRange().getValues();
  const productData = pSheet.getDataRange().getValues();
  
  const productMap = {};
  for (let i = 1; i < productData.length; i++) {
    productMap[String(productData[i][0])] = {
      name: productData[i][1],
      category: productData[i][2],
      minPrice: Number(productData[i][3]),
      maxPrice: Number(productData[i][4]),
      defaultUnit: productData[i][5] || 'יחידות'
    };
  }

  const items = [];
  for (let i = 1; i < listData.length; i++) {
    const id = String(listData[i][0]);
    const p = productMap[id];
    if (p) {
      items.push({
        id: id,
        ...p,
        quantity: Number(listData[i][1]),
        unit: listData[i][2] || p.defaultUnit,
        status: listData[i][3] || 'PENDING',
        notes: listData[i][5] || ''
      });
    }
  }
  return jsonResponse({ status: 'success', data: items });
}

function saveShoppingList(listId, items) {
  if (!listId) listId = 'default';
  const sheetName = 'SHPLST_' + listId;
  let sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) sheet = ensureListSheet(listId);
  
  sheet.clearContents();
  sheet.appendRow(['ID', 'Quantity', 'Unit', 'Status', 'DateAdded', 'Notes']);
  const rows = items.map(item => [item.id, item.quantity, item.unit, item.status, new Date(), item.notes || '']);
  if (rows.length > 0) sheet.getRange(2, 1, rows.length, 6).setValues(rows);
  return jsonResponse({ status: 'success' });
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
`;
