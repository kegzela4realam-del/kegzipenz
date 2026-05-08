/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Trash2, 
  Calendar, 
  Tag, 
  CreditCard, 
  DollarSign, 
  ArrowUpRight, 
  TrendingDown,
  PieChart,
  LayoutDashboard,
  LogOut,
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { Expense, Category, PaymentMethod, CATEGORIES, PAYMENT_METHODS } from './types.ts';
import Auth from './components/Auth.tsx';
import { auth, db } from './lib/firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Other');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Auth Listener
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setExpenses([]);
        setLoading(false);
      }
    });
  }, []);

  // Firestore Listener
  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const q = query(
      collection(db, 'expenses'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })) as Expense[];
      setExpenses(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'expenses');
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogout = () => {
    signOut(auth);
  };

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount || !user) return;

    const newExpenseData = {
      description,
      amount: parseFloat(amount),
      category,
      paymentMethod,
      date,
      userId: user.uid,
      createdAt: serverTimestamp()
    };

    try {
      await addDoc(collection(db, 'expenses'), newExpenseData);
      setDescription('');
      setAmount('');
      setIsFormOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'expenses');
    }
  };

  const deleteExpense = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `expenses/${id}`);
    }
  };

  const totalSpent = useMemo(() => {
    return expenses.reduce((sum, e) => sum + e.amount, 0);
  }, [expenses]);

  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    expenses.forEach(e => {
      totals[e.category] = (totals[e.category] || 0) + e.amount;
    });
    return Object.entries(totals).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="w-8 h-8 border-4 border-white/10 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  return (
    <div id="app-container" className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] font-sans selection:bg-white/10 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header */}
        <header id="header" className="flex justify-between items-center border-b border-white/5 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-bold text-white/30 uppercase tracking-widest">
              <UserIcon size={12} />
              <span>Signed in as {user?.displayName || user?.email}</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-white">Ledger</h1>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsFormOpen(!isFormOpen)}
              className="flex items-center gap-2 bg-white text-black px-4 py-2 rounded-full hover:bg-gray-200 transition-all active:scale-95 shadow-sm"
            >
              <Plus size={18} />
              <span className="text-sm font-medium hidden sm:inline">Add Entry</span>
            </button>
            <button 
              onClick={handleLogout}
              className="p-2 text-white/40 hover:text-white transition-colors rounded-full hover:bg-white/5"
              title="Sign Out"
            >
              <LogOut size={20} />
            </button>
          </div>
        </header>

        {/* Overview Stats */}
        <div id="stats-grid" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#141414] p-6 rounded-3xl border border-white/5 shadow-sm flex flex-col justify-between h-40"
          >
            <div className="flex justify-between items-start">
              <span className="p-2 bg-blue-500/10 text-blue-400 rounded-xl"><LayoutDashboard size={20} /></span>
              <span className="text-xs font-semibold text-white/30 uppercase tracking-widest">Total Spent</span>
            </div>
            <div className="space-y-1">
              <p className="text-3xl font-bold tracking-tight text-white">${totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
              <div className="flex items-center gap-1 text-xs text-white/30">
                <ArrowUpRight size={14} className="text-red-400" />
                <span>Personal ledger</span>
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-[#141414] p-6 rounded-3xl border border-white/5 shadow-sm flex flex-col justify-between h-40"
          >
             <div className="flex justify-between items-start">
              <span className="p-2 bg-green-500/10 text-green-400 rounded-xl"><PieChart size={20} /></span>
              <span className="text-xs font-semibold text-white/30 uppercase tracking-widest">Top Category</span>
            </div>
            <div className="space-y-1">
              <p className="text-3xl font-bold tracking-tight truncate pr-2 text-white">{categoryTotals[0]?.[0] || 'None'}</p>
              <p className="text-xs text-white/30">
                {categoryTotals[0] ? `$${categoryTotals[0][1].toLocaleString()}` : 'No data recorded'}
              </p>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-[#141414] p-6 rounded-3xl border border-white/5 shadow-sm flex flex-col justify-between h-40"
          >
             <div className="flex justify-between items-start">
              <span className="p-2 bg-orange-500/10 text-orange-400 rounded-xl"><TrendingDown size={20} /></span>
              <span className="text-xs font-semibold text-white/30 uppercase tracking-widest">Records</span>
            </div>
            <div className="space-y-1">
              <p className="text-3xl font-bold tracking-tight text-white">{expenses.length}</p>
              <p className="text-xs text-white/30">Individual transactions</p>
            </div>
          </motion.div>
        </div>

        {/* Add Form */}
        <AnimatePresence>
          {isFormOpen && (
            <motion.div 
              id="add-entry-form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <form onSubmit={addExpense} className="bg-[#141414] p-8 rounded-3xl border border-white/10 shadow-2xl shadow-black/40 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-white/30 uppercase tracking-widest">Description</label>
                    <input 
                      type="text" 
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Coffee, Groceries, Rent..."
                      className="w-full bg-white/5 border-none rounded-xl p-3 focus:ring-2 focus:ring-white/20 outline-none transition-all placeholder:text-white/10 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-white/30 uppercase tracking-widest">Amount ($)</label>
                    <input 
                      type="number" 
                      step="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-white/5 border-none rounded-xl p-3 focus:ring-2 focus:ring-white/20 outline-none transition-all placeholder:text-white/10 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-white/30 uppercase tracking-widest">Category</label>
                    <select 
                      value={category}
                      onChange={(e) => setCategory(e.target.value as Category)}
                      className="w-full bg-white/5 border-none rounded-xl p-3 focus:ring-2 focus:ring-white/20 outline-none transition-all cursor-pointer text-sm text-white"
                    >
                      {CATEGORIES.map(c => (
                        <option key={c} value={c} className="bg-[#141414]">{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-white/30 uppercase tracking-widest">Payment Method</label>
                    <select 
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full bg-white/5 border-none rounded-xl p-3 focus:ring-2 focus:ring-white/20 outline-none transition-all cursor-pointer text-sm text-white"
                    >
                      {PAYMENT_METHODS.map(m => (
                        <option key={m} value={m} className="bg-[#141414]">{m}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-white/30 uppercase tracking-widest">Date</label>
                    <input 
                      type="date" 
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full bg-white/5 border-none rounded-xl p-3 focus:ring-2 focus:ring-white/20 outline-none transition-all cursor-pointer text-sm text-white"
                    />
                  </div>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button 
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-6 py-2 text-sm font-semibold text-white/40 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="bg-white text-black px-8 py-2 rounded-xl text-sm font-semibold hover:bg-gray-200 transition-all shadow-md active:scale-95"
                  >
                    Save Entry
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Table Content */}
        <div id="records-section" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white/30 uppercase tracking-widest">Recent Activity</h2>
            <div className="text-xs text-white/30 italic">Showing {expenses.length} entries</div>
          </div>
          
          <div className="bg-[#141414] rounded-3xl border border-white/5 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table id="expense-table" className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="px-6 py-4 text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] w-32">Date</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Description</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Category</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Method</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] text-right">Amount</th>
                    <th className="px-6 py-4 w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <AnimatePresence initial={false}>
                    {loading ? (
                       <tr>
                        <td colSpan={6} className="px-6 py-20 text-center text-white/20">
                          <div className="flex flex-col items-center gap-3">
                            <div className="w-8 h-8 border-4 border-white/10 border-t-white rounded-full animate-spin" />
                            <p className="text-sm font-medium">Syncing with database...</p>
                          </div>
                        </td>
                      </tr>
                    ) : expenses.length > 0 ? (
                      expenses.map((expense) => (
                        <motion.tr 
                          key={expense._id || expense.id}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="group hover:bg-white/5 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <span className="flex items-center gap-2 text-xs font-mono text-white/40">
                               <Calendar size={12} className="opacity-40" />
                               {new Date(expense.date).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-medium text-white leading-none">{expense.description}</span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/10 text-[10px] font-bold text-white uppercase tracking-wide">
                              <Tag size={10} className="opacity-60" />
                              {expense.category}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="flex items-center gap-2 text-xs text-white/40">
                              <CreditCard size={12} className="opacity-40" />
                              {expense.paymentMethod}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="text-sm font-bold text-white font-mono tracking-tight">
                              ${expense.amount.toFixed(2)}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              onClick={() => deleteExpense((expense._id || expense.id)!)}
                              className="p-2 text-white/20 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 outline-none"
                              title="Delete entry"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </motion.tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-6 py-20 text-center text-white/20">
                          <div className="flex flex-col items-center gap-3">
                            <DollarSign size={32} className="opacity-10" />
                            <p className="text-sm font-medium">No records found. Start by adding your first expense.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <footer className="pt-8 text-center border-t border-white/5">
          <p className="text-[10px] font-bold text-white/10 uppercase tracking-[0.3em]">Built for Daily Use • Connected to Cloud</p>
        </footer>
      </div>
    </div>
  );
}
