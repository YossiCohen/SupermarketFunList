import React, { useState } from 'react';
import { Product, UnitType, CategoryDef } from '../types';
import { estimateProductInfo, estimateProductCategory, parseAndEstimateList } from '../services/geminiService';
import { Sparkles, Edit, Search, Plus, Loader2, Tags, CheckSquare, Square, Trash2 } from 'lucide-react';
import { UNIT_TYPES } from '../constants';

interface ProductListProps {
  products: Product[];
  categories: CategoryDef[];
  onAddProduct: (p: Product) => void;
  onEditProduct: (p: Product) => void;
  onDeleteProduct?: (id: string) => void;
}

const ProductList: React.FC<ProductListProps> = ({ products, categories, onAddProduct, onEditProduct, onDeleteProduct }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Bulk AI Add State
  const [isBulkAiOpen, setIsBulkAiOpen] = useState(false);
  const [bulkAiText, setBulkAiText] = useState('');
  const [isBulkAiProcessing, setIsBulkAiProcessing] = useState(false);

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkPriceLoading, setIsBulkPriceLoading] = useState(false);
  const [isBulkCategoryLoading, setIsBulkCategoryLoading] = useState(false);
  
  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('other');
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [defaultUnit, setDefaultUnit] = useState<UnitType>('יחידות');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [sortMethod, setSortMethod] = useState<'name' | 'category'>('name');

  const openModal = (product?: Product) => {
    if (product) {
      setEditingId(product.id);
      setName(product.name);
      setCategory(product.category);
      // Map category Name back to ID for dropdown if possible
      const catObj = categories.find(c => c.name === product.category);
      if (catObj) setCategory(catObj.id);

      setMinPrice(product.minPrice);
      setMaxPrice(product.maxPrice);
      setDefaultUnit(product.defaultUnit || 'יחידות');
    } else {
      setEditingId(null);
      setName('');
      setCategory('other');
      setMinPrice(0);
      setMaxPrice(0);
      setDefaultUnit('יחידות');
    }
    setIsModalOpen(true);
  };

  const handleAiEstimate = async () => {
    if (!name) return;
    setIsAiLoading(true);
    try {
      const estimates = await estimateProductInfo(name);
      setMinPrice(estimates.minPrice);
      setMaxPrice(estimates.maxPrice);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleCategoryChange = (newCat: string) => {
      setCategory(newCat);
      const catName = categories.find(c => c.id === newCat)?.name || '';
      if (catName.includes('ירקות') && !editingId) {
          setDefaultUnit('ק"ג');
      }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const catName = categories.find(c => c.id === category)?.name || 'כללי';
    const product: Product = {
      id: editingId || Date.now().toString(),
      name,
      category: catName, // Store Name
      minPrice,
      maxPrice,
      defaultUnit,
      lastUpdated: new Date().toISOString()
    };

    if (editingId) {
      onEditProduct(product);
    } else {
      onAddProduct(product);
    }
    setIsModalOpen(false);
  };

  const handleBulkAiSubmit = async () => {
    if (!bulkAiText.trim()) return;
    setIsBulkAiProcessing(true);
    try {
      const validCatNames = categories.map(c => c.name);
      const newItems = await parseAndEstimateList(bulkAiText, validCatNames);
      
      newItems.forEach(item => {
         if (item.name) {
             const prod: Product = {
                 id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
                 name: item.name,
                 category: item.category || 'כללי',
                 minPrice: item.minPrice || 0,
                 maxPrice: item.maxPrice || 0,
                 defaultUnit: 'יחידות',
                 lastUpdated: new Date().toISOString()
             };
             onAddProduct(prod);
         }
      });
      setIsBulkAiOpen(false);
      setBulkAiText('');
    } catch (e) {
      console.error(e);
      alert('שגיאה בעיבוד הנתונים');
    } finally {
      setIsBulkAiProcessing(false);
    }
  };

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  // Filter & Sort
  const filteredProducts = products.filter(p => {
    const matchesText = p.name.includes(filterText);
    const matchesCategory = filterCategory === 'all' || p.category === filterCategory;
    return matchesText && matchesCategory;
  }).sort((a, b) => {
      if (sortMethod === 'name') {
          return a.name.localeCompare(b.name, 'he');
      } else {
          const catCompare = a.category.localeCompare(b.category, 'he');
          if (catCompare !== 0) return catCompare;
          return a.name.localeCompare(b.name, 'he');
      }
  });

  const selectAll = () => {
    if (selectedIds.size === filteredProducts.length && filteredProducts.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredProducts.map(p => p.id)));
    }
  };

  const handleBulkPriceUpdate = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkPriceLoading(true);
    const productsToUpdate = products.filter(p => selectedIds.has(p.id));
    await Promise.all(productsToUpdate.map(async (p) => {
      const estimates = await estimateProductInfo(p.name);
      if (estimates.minPrice > 0) {
        onEditProduct({ ...p, minPrice: estimates.minPrice, maxPrice: estimates.maxPrice });
      }
    }));
    setIsBulkPriceLoading(false);
    setSelectedIds(new Set());
  };

  const handleBulkCategoryUpdate = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkCategoryLoading(true);
    const productsToUpdate = products.filter(p => selectedIds.has(p.id));
    const validCatNames = categories.map(c => c.name);
    await Promise.all(productsToUpdate.map(async (p) => {
      const newCatName = await estimateProductCategory(p.name, validCatNames);
      onEditProduct({ ...p, category: newCatName });
    }));
    setIsBulkCategoryLoading(false);
    setSelectedIds(new Set());
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (confirm('האם למחוק מוצר זה מהמערכת? פעולה זו בלתי הפיכה.')) {
          onDeleteProduct?.(id);
      }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">קטלוג מוצרים</h2>
        <div className="flex gap-2 w-full md:w-auto">
            <button 
            onClick={() => setIsBulkAiOpen(true)}
            className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center gap-2 shadow-md w-full md:w-auto justify-center transition-colors"
            >
            <Sparkles size={20} />
            הוספה מרובה (AI)
            </button>
            <button 
            onClick={() => openModal()}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 shadow-md w-full md:w-auto justify-center transition-colors"
            >
            <Plus size={20} />
            מוצר חדש
            </button>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
         <div className="bg-blue-50 dark:bg-blue-900/30 p-3 rounded-xl border border-blue-200 dark:border-blue-800 flex flex-wrap items-center gap-4 animate-in slide-in-from-top-2">
            <span className="font-semibold text-blue-800 dark:text-blue-200">{selectedIds.size} נבחרו</span>
            <div className="flex gap-2">
               <button onClick={handleBulkPriceUpdate} disabled={isBulkPriceLoading} className="bg-white dark:bg-gray-800 border dark:border-gray-600 p-2 rounded flex items-center gap-2 text-sm dark:text-gray-200">
                  {isBulkPriceLoading ? <Loader2 size={16} className="animate-spin"/> : <Sparkles size={16}/>} מחירים
               </button>
               <button onClick={handleBulkCategoryUpdate} disabled={isBulkCategoryLoading} className="bg-white dark:bg-gray-800 border dark:border-gray-600 p-2 rounded flex items-center gap-2 text-sm dark:text-gray-200">
                  {isBulkCategoryLoading ? <Loader2 size={16} className="animate-spin"/> : <Tags size={16}/>} קטגוריות
               </button>
            </div>
            <button onClick={() => setSelectedIds(new Set())} className="mr-auto text-sm underline text-gray-600 dark:text-gray-400">בטל</button>
         </div>
      )}

      {/* Filters & Sorting */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm flex flex-col gap-4 border border-gray-100 dark:border-gray-700">
        <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
                type="text"
                placeholder="חיפוש מוצר..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="w-full pr-10 pl-4 py-2 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400"
            />
            </div>
            <select 
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="p-2 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
            <option value="all">כל הקטגוריות</option>
            {categories.map(cat => (
                <option key={cat.id} value={cat.name}>{cat.name}</option>
            ))}
            </select>
        </div>
        <div className="flex justify-between items-center border-t pt-4 dark:border-gray-700">
            <div className="flex items-center gap-2">
                <input type="checkbox" id="selectAll" checked={selectedIds.size === filteredProducts.length && filteredProducts.length > 0} onChange={selectAll} className="w-5 h-5 text-blue-600 rounded dark:bg-gray-700 dark:border-gray-600"/>
                <label htmlFor="selectAll" className="text-sm text-gray-700 dark:text-gray-300">בחר הכל</label>
            </div>
            <div className="flex items-center gap-2">
                 <span className="text-sm text-gray-500">מיון:</span>
                 <button 
                   onClick={() => setSortMethod('name')}
                   className={`p-2 rounded-lg border text-sm flex items-center gap-1 ${sortMethod === 'name' ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300' : 'border-gray-200 dark:border-gray-600'}`}
                 >
                    א-ת
                 </button>
                 <button 
                   onClick={() => setSortMethod('category')}
                   className={`p-2 rounded-lg border text-sm flex items-center gap-1 ${sortMethod === 'category' ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300' : 'border-gray-200 dark:border-gray-600'}`}
                 >
                    קטגוריה
                 </button>
            </div>
        </div>
        {/* Count Summary */}
        <div className="text-sm text-gray-500 dark:text-gray-400">
            מציג <span className="font-bold text-gray-900 dark:text-gray-100">{filteredProducts.length}</span> מתוך <span className="font-bold">{products.length}</span> מוצרים
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredProducts.map(product => {
            const catDef = categories.find(c => c.name === product.category);
            const catColor = catDef ? catDef.color : 'text-gray-500';
            
            return (
                <div 
                    key={product.id} 
                    onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) toggleSelection(product.id); }}
                    className={`p-4 pt-12 rounded-xl border cursor-pointer relative group transition-colors ${selectedIds.has(product.id) ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-500' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'}`}
                >
                    {/* Checkbox */}
                    <div className="absolute top-4 left-4 text-blue-600">
                        {selectedIds.has(product.id) ? <CheckSquare size={20}/> : <Square size={20} className="text-gray-300 dark:text-gray-600"/>}
                    </div>
                    
                    {/* Actions */}
                    <div className="absolute top-4 right-4 flex gap-2">
                        <button onClick={(e) => { e.stopPropagation(); openModal(product); }} className="text-gray-400 hover:text-blue-600 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"><Edit size={16} /></button>
                        <button onClick={(e) => handleDelete(product.id, e)} className="text-gray-400 hover:text-red-600 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"><Trash2 size={16} /></button>
                    </div>
                    
                    <h3 className="font-bold text-lg mb-1 text-gray-900 dark:text-gray-100">{product.name}</h3>
                    {/* Category Badge with Color */}
                    <span className={`text-xs px-2 py-1 rounded-full inline-block mb-2 font-medium bg-gray-100 dark:bg-gray-900/50 ${catColor}`}>{product.category}</span>
                    
                    <div className="text-sm flex justify-between text-gray-600 dark:text-gray-400">
                    <span>₪{product.minPrice} - ₪{product.maxPrice}</span>
                    <span className="text-gray-400">{product.defaultUnit}</span>
                    </div>
                </div>
            );
        })}
      </div>

      {/* Modal - Single Product */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-2xl p-6 border border-gray-700">
            <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-gray-100">{editingId ? 'עריכת מוצר' : 'הוספת מוצר חדש'}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">שם המוצר</label>
                <div className="flex gap-2">
                  <input required type="text" value={name} onChange={(e) => setName(e.target.value)} className="flex-1 p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 placeholder-gray-400" />
                  <button type="button" onClick={handleAiEstimate} disabled={isAiLoading || !name} className="px-3 border rounded border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/30">{isAiLoading ? <Loader2 className="animate-spin"/> : <Sparkles/>}</button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">קטגוריה</label>
                    <select value={category} onChange={(e) => handleCategoryChange(e.target.value)} className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800">
                      {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">יחידה</label>
                    <select value={defaultUnit} onChange={(e) => setDefaultUnit(e.target.value as UnitType)} className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800">
                      {UNIT_TYPES.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                    </select>
                  </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">מחיר מינ'</label>
                    <input type="number" step="0.1" value={minPrice} onChange={(e) => setMinPrice(Number(e.target.value))} className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100"/>
                </div>
                <div>
                    <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">מחיר מקס'</label>
                    <input type="number" step="0.1" value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100"/>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300">ביטול</button>
                <button type="submit" className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">שמור</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Bulk AI */}
      {isBulkAiOpen && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
            <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-2xl p-6 border border-gray-700">
                <h3 className="text-lg font-bold mb-2 flex items-center gap-2 text-gray-900 dark:text-gray-100"><Sparkles className="text-purple-500"/> הוספת מוצרים מרובה</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">הדבק רשימת מוצרים (מופרדים בשורות או פסיקים) וה-AI יקטלג ויתמחר אותם אוטומטית.</p>
                
                <textarea 
                    value={bulkAiText}
                    onChange={(e) => setBulkAiText(e.target.value)}
                    placeholder="דוגמא:&#10;חלב&#10;לחם אחיד&#10;10 ביצים&#10;מלפפונים"
                    className="w-full h-40 p-3 border rounded-xl bg-gray-50 dark:bg-gray-900 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-purple-500 outline-none resize-none"
                />
                
                <div className="flex justify-end gap-3 pt-4">
                    <button type="button" onClick={() => setIsBulkAiOpen(false)} disabled={isBulkAiProcessing} className="px-4 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300">ביטול</button>
                    <button type="button" onClick={handleBulkAiSubmit} disabled={isBulkAiProcessing || !bulkAiText.trim()} className="px-6 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 flex items-center gap-2">
                        {isBulkAiProcessing && <Loader2 className="animate-spin" size={16}/>}
                        {isBulkAiProcessing ? 'מעבד...' : 'הוסף מוצרים'}
                    </button>
                </div>
            </div>
          </div>
      )}
    </div>
  );
};

export default ProductList;