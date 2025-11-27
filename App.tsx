
import React, { useState, useEffect, useCallback } from 'react';
import { ViewState, AppSettings, Product, ShoppingItem, ShoppingListMetadata, Theme, ItemStatus, CategoryDef } from './types';
import { fetchProducts, saveProductToSheet, fetchShoppingList, saveShoppingListToSheet, fetchLists, createListInSheet, deleteListInSheet, renameListInSheet, deleteProductFromSheet, fetchCategories } from './services/sheetsService';
import { LayoutGrid, ShoppingCart, Settings as SettingsIcon, Loader, RefreshCw, Moon, Sun, WifiOff } from 'lucide-react';

import ProductList from './components/ProductList';
import ShoppingList from './components/ShoppingList';
import Settings from './components/Settings';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewState>('shopping-list');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  
  // Theme - Default Dark
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
       return (window.localStorage.getItem('theme') as Theme) || 'dark';
    }
    return 'dark';
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryDef[]>([]);
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [lists, setLists] = useState<ShoppingListMetadata[]>([]);
  const [activeListId, setActiveListId] = useState<string>('default');
  
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('shopSmartSettings');
    return saved ? JSON.parse(saved) : { 
      scriptUrl: 'https://script.google.com/macros/s/AKfycbwVJyr-X-ULuGHeYBQlfODeZ7CkZj_kv61zFHvMzLGEFrNV_VUOsu9iG0E7FQ8WmPL8BA/exec', 
      useMockData: false, 
      showCategoryColors: true 
    };
  });

  // Apply Theme
  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Enforce Setup: If no URL, force Settings view.
  useEffect(() => {
      if (!settings.scriptUrl && currentView !== 'settings') {
          setCurrentView('settings');
      }
  }, [settings.scriptUrl, currentView]);

  const loadData = useCallback(async () => {
    // FIX: If no URL, stop loading immediately so Settings can render
    if (!settings.scriptUrl) {
        setLoading(false);
        return;
    }

    setLoading(true);
    setConnectionError(false);

    try {
        // Parallel Fetch
        const [pData, cData, lData] = await Promise.all([
            fetchProducts(settings),
            fetchCategories(settings),
            fetchLists(settings)
        ]);
        
        // Basic validation: if we got arrays, connection is likely okay. 
        // If everything is empty, it might be a new sheet or an error, but let's assume success if no throw.
        setProducts(pData);
        setCategories(cData);
        setLists(lData);
        
        const listToLoad = lData.length > 0 ? (lData.find(l => l.id === activeListId)?.id || lData[0].id) : 'default';
        setActiveListId(listToLoad);
        const sData = await fetchShoppingList(settings, listToLoad);
        setShoppingList(sData);
    } catch (e) {
        console.error("Load error", e);
        setConnectionError(true);
    } finally {
        setLoading(false);
    }
  }, [settings, activeListId]);

  // Initial Load
  useEffect(() => { 
      loadData(); 
  }, [loadData]);

  // --- Handlers ---
  const handleChangeList = async (listId: string) => {
      setActiveListId(listId);
      setLoading(true);
      const sData = await fetchShoppingList(settings, listId);
      setShoppingList(sData);
      setLoading(false);
  };

  const handleCreateList = async (name: string) => {
      setSaving(true);
      const newList = await createListInSheet(settings, name);
      if (newList) {
          setLists(prev => [...prev, newList]);
          handleChangeList(newList.id);
      }
      setSaving(false);
  };

  const handleDeleteList = async (listId: string) => {
      setSaving(true);
      await deleteListInSheet(settings, listId);
      const updatedLists = lists.filter(l => l.id !== listId);
      setLists(updatedLists);
      if (activeListId === listId) {
          const nextList = updatedLists.length > 0 ? updatedLists[0].id : null;
          if (nextList) handleChangeList(nextList);
          else { setShoppingList([]); setActiveListId(''); }
      }
      setSaving(false);
  };

  const handleRenameList = async (listId: string, name: string) => {
      setSaving(true);
      await renameListInSheet(settings, listId, name);
      setLists(prev => prev.map(l => l.id === listId ? { ...l, name } : l));
      setSaving(false);
  };

  const handleDuplicateList = async (listId: string) => {
      const sourceList = lists.find(l => l.id === listId);
      if (!sourceList) return;
      setSaving(true);
      const newList = await createListInSheet(settings, `${sourceList.name} (עותק)`);
      if (newList) {
          const items = await fetchShoppingList(settings, listId);
          await saveShoppingListToSheet(settings, newList.id, items);
          setLists(prev => [...prev, newList]);
          handleChangeList(newList.id);
      }
      setSaving(false);
  };

  const handleResetList = async (listId: string) => {
      setSaving(true);
      const items = await fetchShoppingList(settings, listId);
      const resetItems = items.map(i => ({ ...i, status: ItemStatus.PENDING }));
      setShoppingList(resetItems);
      await saveShoppingListToSheet(settings, listId, resetItems);
      setSaving(false);
  };

  const handleCreateCompletionList = async (listId: string) => {
      const sourceList = lists.find(l => l.id === listId);
      if (!sourceList) return;
      setSaving(true);
      const missingItems = shoppingList.filter(i => i.status === ItemStatus.MISSING);
      if (missingItems.length === 0) { alert('אין פריטים חסרים'); setSaving(false); return; }
      
      const newList = await createListInSheet(settings, `השלמות - ${sourceList.name}`);
      if (newList) {
          const newItems = missingItems.map(i => ({ ...i, status: ItemStatus.PENDING }));
          await saveShoppingListToSheet(settings, newList.id, newItems);
          const remainingItems = shoppingList.filter(i => i.status !== ItemStatus.MISSING);
          setShoppingList(remainingItems);
          await saveShoppingListToSheet(settings, listId, remainingItems);
          setLists(prev => [...prev, newList]);
      }
      setSaving(false);
  };

  const handleAddProduct = async (product: Product) => {
    setSaving(true);
    if (await saveProductToSheet(settings, product)) setProducts(prev => [...prev, product]);
    setSaving(false);
  };

  const handleEditProduct = async (product: Product) => {
    setSaving(true);
    if (await saveProductToSheet(settings, product)) setProducts(prev => prev.map(p => p.id === product.id ? product : p));
    setSaving(false);
  };

  const handleDeleteProduct = async (id: string) => {
      setSaving(true);
      if (await deleteProductFromSheet(settings, id)) setProducts(prev => prev.filter(p => p.id !== id));
      setSaving(false);
  };

  const handleUpdateList = async (items: ShoppingItem[]) => {
    setShoppingList(items);
    setSaving(true);
    await saveShoppingListToSheet(settings, activeListId, items);
    setSaving(false);
  };

  // Render Logic
  const renderContent = () => {
      if (loading) {
          return (
              <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                  <Loader size={40} className="animate-spin mb-4" />
                  <p>טוען נתונים...</p>
              </div>
          );
      }

      if (connectionError) {
          return (
              <div className="flex flex-col items-center justify-center h-64 text-gray-500 dark:text-gray-400 p-6 text-center">
                  <WifiOff size={48} className="mb-4 text-red-500" />
                  <h2 className="text-xl font-bold mb-2 text-gray-800 dark:text-gray-200">שגיאת תקשורת</h2>
                  <p className="mb-6">לא הצלחנו להתחבר לגליון הנתונים. ייתכן שהקישור שגוי או שאין הרשאות מתאימות.</p>
                  <button 
                    onClick={() => setCurrentView('settings')}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    עבור להגדרות
                  </button>
              </div>
          );
      }

      switch (currentView) {
          case 'shopping-list':
              return (
                <ShoppingList 
                    products={products} categories={categories} shoppingList={shoppingList} lists={lists} activeListId={activeListId} showCategoryColors={settings.showCategoryColors}
                    onUpdateList={handleUpdateList} onChangeList={handleChangeList} onCreateList={handleCreateList} onDeleteList={handleDeleteList} onRenameList={handleRenameList}
                    onDuplicateList={handleDuplicateList} onResetList={handleResetList} onCreateCompletionList={handleCreateCompletionList} onAddProduct={handleAddProduct} isSaving={saving}
                />
              );
          case 'products':
              return (
                <ProductList 
                    products={products} categories={categories}
                    onAddProduct={handleAddProduct} onEditProduct={handleEditProduct} onDeleteProduct={handleDeleteProduct}
                />
              );
          case 'settings':
              return (
                <Settings 
                    settings={settings} categories={categories}
                    onSave={(newSettings) => { 
                        setSettings(newSettings); 
                        localStorage.setItem('shopSmartSettings', JSON.stringify(newSettings));
                        // Clear connection error on save so we can try again
                        setConnectionError(false);
                    }}
                    onRefreshCategories={loadData}
                />
              );
          default:
              return null;
      }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 pb-20 transition-colors duration-300">
      <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-10 border-b border-gray-100 dark:border-gray-700">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white"><ShoppingCart size={20}/></div>
            <h1 className="text-xl font-bold bg-gradient-to-l from-blue-600 to-purple-600 bg-clip-text text-transparent">קניות בכיף</h1>
          </div>
          <div className="flex items-center gap-2">
              <button onClick={() => setTheme(prev => prev === 'light' ? 'dark' : 'light')} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full">{theme === 'light' ? <Moon size={20}/> : <Sun size={20}/>}</button>
              {settings.scriptUrl && <button onClick={loadData} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full"><RefreshCw size={20} className={loading ? 'animate-spin' : ''} /></button>}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4">
        {renderContent()}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 z-50">
        <div className="max-w-md mx-auto flex justify-around h-16">
          <button onClick={() => setCurrentView('shopping-list')} className={`flex flex-col items-center justify-center w-full ${currentView === 'shopping-list' ? 'text-blue-500' : 'text-gray-400'}`}><ShoppingCart size={24}/><span className="text-xs">רשימה</span></button>
          <button onClick={() => setCurrentView('products')} className={`flex flex-col items-center justify-center w-full ${currentView === 'products' ? 'text-blue-500' : 'text-gray-400'}`}><LayoutGrid size={24}/><span className="text-xs">מוצרים</span></button>
          <button onClick={() => setCurrentView('settings')} className={`flex flex-col items-center justify-center w-full ${currentView === 'settings' ? 'text-blue-500' : 'text-gray-400'}`}><SettingsIcon size={24}/><span className="text-xs">הגדרות</span></button>
        </div>
      </nav>
    </div>
  );
};

export default App;
