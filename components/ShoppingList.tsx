
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Product, ShoppingItem, ShoppingListMetadata, ItemStatus, UnitType, CategoryDef } from '../types';
import { Trash2, CheckCircle, Circle, Search, Loader2, ListPlus, MoreVertical, Copy, RotateCcw, FileInput, Edit3, ChevronDown, ChevronUp, AlertTriangle, Plus, ShoppingCart, X, Filter } from 'lucide-react';
import { UNIT_TYPES } from '../constants';

interface ShoppingListProps {
  products: Product[];
  categories: CategoryDef[];
  shoppingList: ShoppingItem[];
  lists: ShoppingListMetadata[];
  activeListId: string;
  showCategoryColors: boolean;
  onUpdateList: (items: ShoppingItem[]) => void;
  onChangeList: (listId: string) => void;
  onCreateList: (name: string) => void;
  onDeleteList: (listId: string) => void;
  onRenameList: (listId: string, name: string) => void;
  onDuplicateList: (listId: string) => void;
  onResetList: (listId: string) => void;
  onCreateCompletionList: (listId: string) => void;
  onAddProduct: (product: Product) => void;
  isSaving?: boolean;
}

const ShoppingList: React.FC<ShoppingListProps> = ({ 
  products, categories, shoppingList, lists, activeListId, showCategoryColors,
  onUpdateList, onChangeList, onCreateList, onDeleteList, onRenameList, onDuplicateList, onResetList, onCreateCompletionList, onAddProduct, isSaving 
}) => {
  const [isStoreMode, setIsStoreMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCategory, setSearchCategory] = useState('all');
  const [isNewListModalOpen, setIsNewListModalOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [showListMenu, setShowListMenu] = useState(false);
  const listMenuRef = useRef<HTMLDivElement>(null);
  
  // Quick Add / Rename
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameName, setRenameName] = useState('');
  const [isQuickAddModalOpen, setIsQuickAddModalOpen] = useState(false);
  const [quickAddName, setQuickAddName] = useState('');
  const [quickAddCategory, setQuickAddCategory] = useState<string>('other');

  useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
          if (listMenuRef.current && !listMenuRef.current.contains(event.target as Node)) {
              setShowListMenu(false);
          }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleCategory = (cat: string) => setCollapsedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
  
  const addItem = (product: Product) => {
    const existing = shoppingList.find(i => i.id === product.id);
    if (existing) {
      onUpdateList(shoppingList.map(i => i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      onUpdateList([...shoppingList, { ...product, quantity: 1, status: ItemStatus.PENDING, unit: product.defaultUnit || 'יחידות', notes: '' }]);
    }
  };

  const removeItem = (id: string) => onUpdateList(shoppingList.filter(i => i.id !== id));
  
  const updateItem = (id: string, updates: Partial<ShoppingItem>) => {
    onUpdateList(shoppingList.map(i => i.id === id ? { ...i, ...updates } : i));
  };

  const handleStatusClick = (id: string, currentStatus: ItemStatus) => {
      const nextStatus = currentStatus === ItemStatus.PENDING ? ItemStatus.COMPLETED : (currentStatus === ItemStatus.COMPLETED ? ItemStatus.MISSING : ItemStatus.PENDING);
      updateItem(id, { status: nextStatus });
  };

  const handleCreateListSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newListName.trim()) { onCreateList(newListName); setNewListName(''); setIsNewListModalOpen(false); }
  };
  
  const handleRenameSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      onRenameList(activeListId, renameName);
      setIsRenaming(false);
  };
  
  const handleQuickAddSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const catName = categories.find(c => c.id === quickAddCategory)?.name || 'כללי';
      const newProduct: Product = {
          id: Date.now().toString(), name: quickAddName, category: catName,
          minPrice: 0, maxPrice: 0, defaultUnit: 'יחידות', lastUpdated: new Date().toISOString()
      };
      onAddProduct(newProduct);
      addItem(newProduct);
      setIsQuickAddModalOpen(false);
      setSearchTerm('');
      setSearchCategory('all');
  };

  // Grouping
  const groupedListItems = useMemo(() => {
    const groups: Record<string, ShoppingItem[]> = {};
    shoppingList.forEach(item => {
        const cat = item.category || 'כללי';
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(item);
    });
    return groups;
  }, [shoppingList]);

  // Search results grouping
  const searchResults = useMemo(() => {
      // If filtering by 'all' and no search term, show nothing
      if (!searchTerm && searchCategory === 'all') return [];

      return products.filter(p => {
          const matchesTerm = !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase());
          const matchesCategory = searchCategory === 'all' || p.category === searchCategory;
          return matchesTerm && matchesCategory;
      });
  }, [products, searchTerm, searchCategory]);

  const groupedSearchResults = useMemo(() => {
      const groups: Record<string, Product[]> = {};
      searchResults.forEach(p => {
          const cat = p.category || 'כללי';
          if (!groups[cat]) groups[cat] = [];
          groups[cat].push(p);
      });
      return groups;
  }, [searchResults]);

  // Stats
  const cartTotalMin = shoppingList.filter(i => i.status === ItemStatus.COMPLETED).reduce((acc, item) => acc + (item.minPrice * item.quantity), 0);
  const cartTotalMax = shoppingList.filter(i => i.status === ItemStatus.COMPLETED).reduce((acc, item) => acc + (item.maxPrice * item.quantity), 0);
  const pendingTotal = shoppingList.filter(i => i.status === ItemStatus.PENDING).reduce((acc, item) => acc + (item.minPrice * item.quantity), 0);

  const totalItems = shoppingList.length;
  const completedCount = shoppingList.filter(i => i.status === ItemStatus.COMPLETED).length;
  const missingCount = shoppingList.filter(i => i.status === ItemStatus.MISSING).length;
  const pendingCount = shoppingList.filter(i => i.status === ItemStatus.PENDING).length;

  const activeList = lists.find(l => l.id === activeListId);

  return (
    <div className="flex flex-col min-h-full space-y-4 text-gray-900 dark:text-gray-100 pb-24">
      
      {/* Top Section Wrapper - Prevents shrinking */}
      <div className="flex-shrink-0 space-y-4">
          {/* List Tabs */}
          <div className="bg-gray-50 dark:bg-gray-900 pt-2 pb-2 -mx-4 px-4 border-b border-gray-200 dark:border-gray-800 flex items-center gap-2 overflow-x-auto scrollbar-thin">
             {lists.map(list => (
                 <button
                    key={list.id}
                    onClick={() => onChangeList(list.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap border transition-all ${activeListId === list.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'}`}
                 >
                    {list.name}
                 </button>
             ))}
             <button onClick={() => setIsNewListModalOpen(true)} className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-gray-300">
                <ListPlus size={18} className="text-gray-600 dark:text-gray-300"/>
             </button>
          </div>

          {/* --- Search Area (Top in Edit Mode) --- */}
          {!isStoreMode && (
              <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                        <input 
                            type="text" 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="חפש מוצר להוספה..."
                            className="w-full p-3 pl-10 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-gray-900 dark:text-gray-100 placeholder-gray-400"
                        />
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={18}/>
                        {searchTerm && (
                            <button 
                                onClick={() => setSearchTerm('')}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                            >
                                <X size={16}/>
                            </button>
                        )}
                    </div>
                    
                    <div className="relative w-1/3 max-w-[140px]">
                         <select
                            value={searchCategory}
                            onChange={(e) => setSearchCategory(e.target.value)}
                            className="w-full h-full p-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 outline-none appearance-none pr-8 pl-2"
                         >
                             <option value="all">הכל</option>
                             {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                         </select>
                         <Filter className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16}/>
                    </div>
                  </div>

                  {/* Search Results Grouped */}
                  {(searchTerm || searchCategory !== 'all') && (
                      <div className="mt-4 space-y-4 animate-in fade-in slide-in-from-top-2">
                          {Object.entries(groupedSearchResults).map(([catName, prods]) => (
                              <div key={catName}>
                                  <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">{catName}</h4>
                                  <div className="flex flex-wrap gap-2">
                                      {(prods as Product[]).map(p => (
                                          <button 
                                            key={p.id}
                                            onClick={() => addItem(p)}
                                            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 px-3 py-2 rounded-lg text-sm hover:border-blue-400 hover:shadow-sm transition-all text-right dark:text-gray-200 flex items-center justify-between gap-2"
                                          >
                                              {p.name}
                                              <Plus size={14} className="text-blue-500"/>
                                          </button>
                                      ))}
                                  </div>
                              </div>
                          ))}
                          {searchResults.length === 0 && searchTerm && (
                              <button onClick={() => { setQuickAddName(searchTerm); setQuickAddCategory('other'); setIsQuickAddModalOpen(true); }} className="w-full py-3 border-2 border-dashed border-blue-300 dark:border-blue-800 text-blue-500 rounded-xl flex justify-center items-center gap-2 hover:bg-blue-50 dark:hover:bg-blue-900/10">
                                  <Plus/> צור מוצר חדש: "{searchTerm}"
                              </button>
                          )}
                          {searchResults.length === 0 && !searchTerm && searchCategory !== 'all' && (
                              <div className="text-center text-gray-400 text-sm py-4">אין מוצרים בקטגוריה זו</div>
                          )}
                      </div>
                  )}
              </div>
          )}

          {/* Main Header / Controls */}
          <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
            <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2 relative">
                    <h2 className="text-xl font-bold">{activeList?.name}</h2>
                    <div ref={listMenuRef} className="relative">
                        <button onClick={() => setShowListMenu(!showListMenu)} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"><MoreVertical size={20} /></button>
                        {showListMenu && (
                            <div className="absolute top-8 right-0 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-50 min-w-[180px] overflow-hidden">
                                <button onClick={() => { setIsRenaming(true); setRenameName(activeList?.name || ''); setShowListMenu(false); }} className="w-full text-right px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 text-sm"><Edit3 size={16}/> שנה שם</button>
                                <button onClick={() => { onDuplicateList(activeListId); setShowListMenu(false); }} className="w-full text-right px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 text-sm"><Copy size={16}/> שכפל</button>
                                <button onClick={() => { onResetList(activeListId); setShowListMenu(false); }} className="w-full text-right px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 text-blue-500 flex items-center gap-2 text-sm"><RotateCcw size={16}/> אפס מצב</button>
                                <button onClick={() => { onCreateCompletionList(activeListId); setShowListMenu(false); }} className="w-full text-right px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 text-green-500 flex items-center gap-2 text-sm"><FileInput size={16}/> רשימת השלמות</button>
                                <div className="border-t border-gray-200 dark:border-gray-700 my-1"></div>
                                <button onClick={(e) => { onDeleteList(activeListId); setShowListMenu(false); }} className="w-full text-right px-4 py-2 hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500 flex items-center gap-2 text-sm"><Trash2 size={16}/> מחק</button>
                            </div>
                        )}
                    </div>
                </div>
                
                <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-700 p-1 rounded-lg">
                    <button onClick={() => setIsStoreMode(false)} className={`px-3 py-1 text-sm rounded-md transition-all ${!isStoreMode ? 'bg-white dark:bg-gray-600 shadow text-blue-600 dark:text-blue-300 font-bold' : 'text-gray-500 dark:text-gray-400'}`}>עריכה</button>
                    <button onClick={() => setIsStoreMode(true)} className={`px-3 py-1 text-sm rounded-md transition-all ${isStoreMode ? 'bg-white dark:bg-gray-600 shadow text-green-600 dark:text-green-300 font-bold' : 'text-gray-500 dark:text-gray-400'}`}>בסופר</button>
                </div>
            </div>

            {/* Totals */}
            <div className="text-sm flex flex-col gap-2">
                 {isStoreMode ? (
                     <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-gray-500 dark:text-gray-400">
                             <span>סה"כ עגלה: <span className="font-bold text-green-600 dark:text-green-400">₪{cartTotalMin.toFixed(0)} - ₪{cartTotalMax.toFixed(0)}</span></span>
                             <span>{completedCount}/{totalItems} מוצרים</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-medium pt-1 border-t border-gray-100 dark:border-gray-700">
                            <span className="text-green-600 dark:text-green-400">בעגלה: {completedCount}</span>
                            <span className="text-orange-500 dark:text-orange-400">חסרים: {missingCount}</span>
                            <span className="text-gray-500 dark:text-gray-400">נותרו: {pendingCount}</span>
                        </div>
                     </div>
                 ) : (
                     <div className="flex justify-between items-center text-gray-500 dark:text-gray-400">
                        <span>צפי לרכישה: <span className="font-bold text-blue-600 dark:text-blue-400">₪{pendingTotal.toFixed(0)}</span></span>
                        <span>{completedCount}/{totalItems} מוצרים</span>
                     </div>
                 )}
            </div>
            
            {/* Progress Bar */}
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 mt-2">
               <div className="bg-green-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${totalItems ? (completedCount / totalItems) * 100 : 0}%` }}></div>
            </div>
          </div>
      </div>

      {/* --- Shopping List Items --- */}
      <div className="space-y-3 flex-grow">
         {Object.entries(groupedListItems).map(([catName, items]) => {
             const catDef = categories.find(c => c.name === catName) || { name: catName, color: 'text-gray-500', icon: '📦' };
             const isCollapsed = collapsedCategories[catName];
             
             // Category Stats for Store Mode
             const catTotal = (items as ShoppingItem[]).length;
             const catDone = (items as ShoppingItem[]).filter(i => i.status === ItemStatus.COMPLETED).length;
             const catMissing = (items as ShoppingItem[]).filter(i => i.status === ItemStatus.MISSING).length;
             const catPending = (items as ShoppingItem[]).filter(i => i.status === ItemStatus.PENDING).length;

             return (
                 <div key={catName} className={`bg-white dark:bg-gray-800 rounded-xl border ${showCategoryColors ? 'border-l-4' : ''} border-gray-200 dark:border-gray-700 shadow-sm`} style={{ borderLeftColor: showCategoryColors ? undefined : undefined, borderLeftWidth: showCategoryColors ? '4px' : '1px' }}>
                     <div 
                        onClick={() => toggleCategory(catName)}
                        className={`px-4 py-3 flex justify-between items-center cursor-pointer select-none bg-gray-50 dark:bg-gray-800/50 rounded-t-xl hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors`}
                     >
                        <div className="flex items-center gap-2 flex-wrap">
                             <div className="flex items-center gap-2">
                                <span className="text-xl">{showCategoryColors ? catDef.icon : ''}</span>
                                <span className={`font-medium ${showCategoryColors ? catDef.color : 'text-gray-700 dark:text-gray-300'}`}>{catName}</span>
                             </div>
                             
                             {/* Category Stats Badge (Visible in Store Mode) */}
                             {isStoreMode && (
                                 <div className="flex gap-2 text-xs mr-3 opacity-80">
                                     {catDone > 0 && <span className="text-green-600 dark:text-green-400 font-medium">בעגלה: {catDone}</span>}
                                     {catMissing > 0 && <span className="text-orange-500 dark:text-orange-400 font-medium">חסר: {catMissing}</span>}
                                     {catPending > 0 && <span className="text-gray-500 dark:text-gray-400">נותר: {catPending}</span>}
                                 </div>
                             )}
                        </div>
                        {isCollapsed ? <ChevronDown size={16} className="text-gray-400"/> : <ChevronUp size={16} className="text-gray-400"/>}
                     </div>
                     
                     {!isCollapsed && (
                         <div className="divide-y divide-gray-100 dark:divide-gray-700">
                             {(items as ShoppingItem[]).map(item => (
                                 <div key={item.id} className={`p-3 flex justify-between items-start transition-colors ${item.status === ItemStatus.COMPLETED ? 'bg-green-50/30 dark:bg-green-900/10' : ''} ${item.status === ItemStatus.MISSING ? 'bg-orange-50/30 dark:bg-orange-900/10' : ''}`}>
                                     <div className="flex items-start gap-3 flex-1">
                                         <button onClick={() => handleStatusClick(item.id, item.status)} className="mt-1 flex-shrink-0">
                                             {item.status === ItemStatus.COMPLETED ? <CheckCircle className="text-green-500" size={24}/> : 
                                              item.status === ItemStatus.MISSING ? <AlertTriangle className="text-orange-500" size={24}/> :
                                              <Circle className="text-gray-300 dark:text-gray-600" size={24}/>}
                                         </button>
                                         <div className="flex-1">
                                             <div className={`text-lg leading-tight text-gray-900 dark:text-gray-100 ${item.status === ItemStatus.COMPLETED ? 'line-through opacity-50' : ''}`}>{item.name}</div>
                                             
                                             {isStoreMode ? (
                                                 <div className="text-sm text-gray-500 mt-1 font-mono flex items-center">
                                                     <span className="font-bold text-gray-800 dark:text-gray-200">{item.quantity} {item.unit}</span>
                                                     {item.notes && <span className="mr-2 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 px-1 rounded text-xs">{item.notes}</span>}
                                                 </div>
                                             ) : (
                                                 <div className="mt-2 space-y-2">
                                                     <div className="flex items-center gap-2">
                                                         <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700">
                                                             <button onClick={() => updateItem(item.id, { quantity: Math.max(1, item.quantity - 1) })} className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 font-bold">-</button>
                                                             <input 
                                                                type="number"
                                                                min="0"
                                                                value={item.quantity}
                                                                onChange={(e) => updateItem(item.id, { quantity: parseFloat(e.target.value) || 0 })}
                                                                className="w-12 text-center text-sm font-bold text-gray-900 dark:text-gray-100 bg-transparent border-none focus:ring-0 p-0 no-spinner"
                                                             />
                                                             <button onClick={() => updateItem(item.id, { quantity: item.quantity + 1 })} className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 font-bold">+</button>
                                                         </div>
                                                         <select 
                                                            value={item.unit} 
                                                            onChange={(e) => updateItem(item.id, { unit: e.target.value as UnitType })} 
                                                            className="text-sm bg-transparent border-none p-0 focus:ring-0 text-gray-600 dark:text-gray-400 bg-none cursor-pointer"
                                                            style={{ WebkitAppearance: 'none' }}
                                                         >
                                                             {UNIT_TYPES.map(u => <option key={u} value={u} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100">{u}</option>)}
                                                         </select>
                                                     </div>
                                                     <input 
                                                        type="text" 
                                                        value={item.notes || ''} 
                                                        onChange={(e) => updateItem(item.id, { notes: e.target.value })} 
                                                        placeholder="הערות..." 
                                                        className="w-full text-xs bg-transparent border-b border-gray-200 dark:border-gray-700 focus:border-blue-500 outline-none text-gray-700 dark:text-gray-300"
                                                     />
                                                 </div>
                                             )}
                                         </div>
                                     </div>
                                     {!isStoreMode && (
                                         <button onClick={() => removeItem(item.id)} className="text-gray-300 hover:text-red-500 p-1"><Trash2 size={18}/></button>
                                     )}
                                 </div>
                             ))}
                         </div>
                     )}
                 </div>
             );
         })}
      </div>

      {/* Saving Indicator */}
      {isSaving && <div className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-gray-900/80 text-white px-4 py-2 rounded-full flex gap-2 backdrop-blur-sm z-50 text-xs"><Loader2 className="animate-spin" size={16}/> שומר...</div>}

      {/* Modals (New List, Rename, Quick Add) */}
      {(isNewListModalOpen || isRenaming) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
           <div className="bg-white dark:bg-gray-800 p-6 rounded-xl w-full max-w-sm shadow-xl border border-gray-700">
               <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-gray-100">{isRenaming ? 'שנה שם' : 'רשימה חדשה'}</h3>
               <form onSubmit={isRenaming ? handleRenameSubmit : handleCreateListSubmit}>
                   <input autoFocus value={isRenaming ? renameName : newListName} onChange={e => isRenaming ? setRenameName(e.target.value) : setNewListName(e.target.value)} className="w-full p-2 border rounded mb-4 bg-transparent border-gray-500 text-gray-900 dark:text-gray-100" placeholder="שם הרשימה"/>
                   <div className="flex justify-end gap-2">
                       <button type="button" onClick={() => { setIsNewListModalOpen(false); setIsRenaming(false); }} className="px-4 py-2 text-gray-600 dark:text-gray-300">ביטול</button>
                       <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">אישור</button>
                   </div>
               </form>
           </div>
        </div>
      )}

      {isQuickAddModalOpen && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
             <div className="bg-white dark:bg-gray-800 p-6 rounded-xl w-full max-w-sm shadow-xl border border-gray-700">
                 <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-gray-100">הוספת מוצר חדש</h3>
                 <form onSubmit={handleQuickAddSubmit} className="space-y-4">
                     <input value={quickAddName} onChange={e => setQuickAddName(e.target.value)} className="w-full p-2 border rounded bg-transparent border-gray-500 text-gray-900 dark:text-gray-100" placeholder="שם המוצר" required/>
                     <select value={quickAddCategory} onChange={e => setQuickAddCategory(e.target.value)} className="w-full p-2 border rounded bg-transparent border-gray-500 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800">
                         {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                     </select>
                     <div className="flex justify-end gap-2 pt-2">
                         <button type="button" onClick={() => setIsQuickAddModalOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-300">ביטול</button>
                         <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">הוסף</button>
                     </div>
                 </form>
             </div>
          </div>
      )}
    </div>
  );
};

export default ShoppingList;
