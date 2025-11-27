
import React, { useState } from 'react';
import { AppSettings, CategoryDef } from '../types';
import { GAS_SCRIPT_TEMPLATE } from '../constants';
import { setupSpreadsheet, saveCategoryToSheet, deleteCategoryFromSheet } from '../services/sheetsService';
import { Copy, Check, Save, Server, Loader2, AlertCircle, Palette, Trash2, Plus, Edit } from 'lucide-react';

interface SettingsProps {
  settings: AppSettings;
  categories: CategoryDef[];
  onSave: (newSettings: AppSettings) => void;
  onRefreshCategories: () => void;
}

const Settings: React.FC<SettingsProps> = ({ settings, categories, onSave, onRefreshCategories }) => {
  const [url, setUrl] = useState(settings.scriptUrl);
  const [showCategoryColors, setShowCategoryColors] = useState(settings.showCategoryColors ?? false);
  const [copied, setCopied] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{success: boolean, message: string} | null>(null);

  // Category Edit State
  const [editingCat, setEditingCat] = useState<CategoryDef | null>(null);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(GAS_SCRIPT_TEMPLATE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveSettings = () => {
    onSave({
      scriptUrl: url,
      useMockData: false, // Enforced false
      showCategoryColors: showCategoryColors
    });
    alert('ההגדרות נשמרו בהצלחה');
  };

  const handleCheckConnection = async () => {
    setIsChecking(true);
    setCheckResult(null);
    const result = await setupSpreadsheet(url);
    setCheckResult(result);
    setIsChecking(false);
    
    if (result.success) {
        onSave({ scriptUrl: url, useMockData: false, showCategoryColors });
        onRefreshCategories();
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingCat) return;
      
      const toSave = { ...editingCat };
      if (!toSave.id) toSave.id = `cat_${Date.now()}`;
      
      await saveCategoryToSheet({ ...settings, scriptUrl: url }, toSave);
      setIsCatModalOpen(false);
      onRefreshCategories();
  };

  const handleDeleteCategory = async (id: string) => {
      if (confirm('מחיקת קטגוריה תעביר את כל המוצרים שלה ל"כללי". האם להמשיך?')) {
          await deleteCategoryFromSheet({ ...settings, scriptUrl: url }, id);
          onRefreshCategories();
      }
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-8 text-gray-900 dark:text-gray-100">
      <h2 className="text-2xl font-bold mb-4">הגדרות</h2>

      {/* Connection Section */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold mb-4 text-blue-700 dark:text-blue-400">חיבור ל-Google Sheets</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
                כתובת ה-Web App של הגוגל סקריפט
            </label>
            <input
                type="text"
                value={url}
                onChange={(e) => {
                    setUrl(e.target.value);
                    setCheckResult(null);
                }}
                placeholder="https://script.google.com/macros/s/..."
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ltr text-left"
                dir="ltr"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
             <button
                onClick={handleCheckConnection}
                disabled={isChecking || !url}
                className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors shadow-sm disabled:opacity-50 text-sm"
             >
                {isChecking ? <Loader2 size={16} className="animate-spin"/> : <Server size={16}/>}
                בדוק חיבור והתקן גליונות
             </button>

             {checkResult && (
                 <div className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${checkResult.success ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                     {checkResult.success ? <Check size={16}/> : <AlertCircle size={16}/>}
                     {checkResult.message}
                 </div>
             )}
          </div>
        </div>

        <div className="mt-6 flex justify-between items-center border-t border-gray-100 dark:border-gray-700 pt-4">
             <div className="flex items-center gap-3">
                <input 
                    type="checkbox" 
                    id="catColors"
                    checked={showCategoryColors} 
                    onChange={(e) => setShowCategoryColors(e.target.checked)}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600"
                />
                <label htmlFor="catColors" className="text-gray-700 dark:text-gray-300 select-none cursor-pointer flex items-center gap-2">
                    <Palette size={18} />
                    הצג צבעי קטגוריות
                </label>
            </div>
            
            <button
                onClick={handleSaveSettings}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors shadow-md font-medium"
            >
                <Save size={18} />
                שמור הגדרות
            </button>
        </div>
      </div>

      {/* Categories Management */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">ניהול קטגוריות</h3>
              <button 
                onClick={() => {
                    setEditingCat({ id: '', name: '', color: 'text-gray-500', icon: '📦' });
                    setIsCatModalOpen(true);
                }}
                className="text-sm bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 px-3 py-1.5 rounded-lg flex items-center gap-2"
              >
                  <Plus size={16}/> חדש
              </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {categories.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-900/50">
                      <div className="flex items-center gap-3">
                          <span className="text-xl">{cat.icon}</span>
                          <span className={`font-medium ${showCategoryColors ? cat.color : ''}`}>{cat.name}</span>
                      </div>
                      <div className="flex gap-1">
                          <button 
                             onClick={() => { setEditingCat(cat); setIsCatModalOpen(true); }}
                             className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md"
                          >
                              <Edit size={16} className="text-blue-500"/>
                          </button>
                          {!cat.isSystem && (
                            <button 
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md"
                            >
                                <Trash2 size={16} className="text-red-500"/>
                            </button>
                          )}
                      </div>
                  </div>
              ))}
          </div>
      </div>

      {/* Tutorial Section */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold mb-4 text-green-700 dark:text-green-400">הוראות התקנה (חובה לעדכן סקריפט!)</h3>
        <div className="relative group">
            <div className="absolute top-2 right-2 flex gap-2">
                <button 
                  onClick={handleCopy}
                  className="bg-gray-100 dark:bg-gray-700 hover:bg-white dark:hover:bg-gray-600 border border-gray-200 dark:border-gray-600 p-2 rounded-md shadow-sm transition-all flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-200"
                >
                  {copied ? <Check size={16} className="text-green-600 dark:text-green-400"/> : <Copy size={16}/>}
                  {copied ? 'הועתק!' : 'העתק קוד'}
                </button>
            </div>
            <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm font-mono h-48 ltr text-left border border-gray-700" dir="ltr">
                {GAS_SCRIPT_TEMPLATE}
            </pre>
        </div>
      </div>

      {/* Category Modal */}
      {isCatModalOpen && editingCat && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-sm shadow-xl border border-gray-200 dark:border-gray-700">
                  <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-gray-100">{editingCat.id ? 'עריכת קטגוריה' : 'קטגוריה חדשה'}</h3>
                  <form onSubmit={handleSaveCategory} className="space-y-4">
                      <div>
                          <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">שם</label>
                          <input 
                            value={editingCat.name} 
                            onChange={e => setEditingCat({...editingCat, name: e.target.value})}
                            className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100"
                            required
                          />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">אייקון (אימוג'י)</label>
                            <input 
                                value={editingCat.icon} 
                                onChange={e => setEditingCat({...editingCat, icon: e.target.value})}
                                className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-center text-xl text-gray-900 dark:text-gray-100"
                            />
                          </div>
                          <div>
                            <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">צבע (Tailwind)</label>
                            <select 
                                value={editingCat.color}
                                onChange={e => setEditingCat({...editingCat, color: e.target.value})}
                                className="w-full p-2 border rounded bg-transparent border-gray-300 dark:border-gray-600 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800"
                                dir="ltr"
                            >
                                <option value="text-gray-500">Gray</option>
                                <option value="text-red-500">Red</option>
                                <option value="text-blue-500">Blue</option>
                                <option value="text-green-500">Green</option>
                                <option value="text-yellow-500">Yellow</option>
                                <option value="text-purple-500">Purple</option>
                                <option value="text-pink-500">Pink</option>
                                <option value="text-indigo-500">Indigo</option>
                                <option value="text-orange-500">Orange</option>
                                <option value="text-teal-500">Teal</option>
                            </select>
                          </div>
                      </div>
                      <div className="flex justify-end gap-2 mt-4">
                          <button type="button" onClick={() => setIsCatModalOpen(false)} className="px-4 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300">ביטול</button>
                          <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">שמור</button>
                      </div>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
};

export default Settings;
