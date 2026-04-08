/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { QrCode, CheckCircle2, XCircle, Package, MessageSquare, RefreshCw } from 'lucide-react';

export default function App() {
  const [status, setStatus] = useState<string>('INITIALIZING');
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [inventory, setInventory] = useState<any[]>([]);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      setStatus(data.status);
      setQrCode(data.qr);
    } catch (error) {
      console.error("Failed to fetch status", error);
    }
  };

  const fetchInventory = async () => {
    try {
      const res = await fetch('/api/inventory');
      const data = await res.json();
      setInventory(data);
    } catch (error) {
      console.error("Failed to fetch inventory", error);
    }
  };

  useEffect(() => {
    fetchStatus();
    fetchInventory();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleDisconnect = async () => {
    await fetch('/api/disconnect', { method: 'POST' });
    fetchStatus();
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
            w
          </div>
          <h1 className="text-xl font-bold tracking-tight">wuha</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">Vendor ID: VEND-001</span>
          <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5
            ${status === 'CONNECTED' ? 'bg-green-100 text-green-700' : 
              status === 'QR_READY' ? 'bg-yellow-100 text-yellow-700' : 
              'bg-red-100 text-red-700'}`}>
            {status === 'CONNECTED' && <CheckCircle2 className="w-3.5 h-3.5" />}
            {status === 'QR_READY' && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            {(status === 'DISCONNECTED' || status === 'INITIALIZING') && <XCircle className="w-3.5 h-3.5" />}
            {status === 'CONNECTED' ? 'Online' : status === 'QR_READY' ? 'Awaiting Scan' : status === 'INITIALIZING' ? 'Initializing' : 'Offline'}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Connection & Status */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100">
              <h2 className="font-semibold flex items-center gap-2">
                <QrCode className="w-5 h-5 text-gray-500" />
                WhatsApp Connection
              </h2>
            </div>
            <div className="p-6 flex flex-col items-center justify-center min-h-[300px] text-center">
              {status === 'CONNECTED' ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-medium text-lg">Agent is Active</h3>
                    <p className="text-sm text-gray-500 mt-1">wuha is currently monitoring your WhatsApp and responding to inquiries.</p>
                  </div>
                  <button 
                    onClick={handleDisconnect}
                    className="mt-4 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors"
                  >
                    Disconnect Device
                  </button>
                </div>
              ) : status === 'QR_READY' && qrCode ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="p-2 bg-white rounded-xl border border-gray-200 shadow-sm">
                    <img src={qrCode} alt="WhatsApp QR Code" className="w-48 h-48" />
                  </div>
                  <div>
                    <h3 className="font-medium">Link your WhatsApp</h3>
                    <p className="text-sm text-gray-500 mt-1">Open WhatsApp on your phone, go to Linked Devices, and scan this QR code.</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4">
                  <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
                  <p className="text-sm text-gray-500">Initializing WhatsApp client...</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100">
              <h2 className="font-semibold flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-gray-500" />
                Agent Settings
              </h2>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">Smart Contact Filtering</p>
                  <p className="text-xs text-gray-500">Ignore saved contacts</p>
                </div>
                <div className="w-10 h-6 bg-green-500 rounded-full relative cursor-pointer">
                  <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-1 shadow-sm"></div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">Smart Upselling</p>
                  <p className="text-xs text-gray-500">Suggest alternatives</p>
                </div>
                <div className="w-10 h-6 bg-green-500 rounded-full relative cursor-pointer">
                  <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-1 shadow-sm"></div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">Zero Hallucination (Temp 0.0)</p>
                  <p className="text-xs text-gray-500">Strict factual responses only</p>
                </div>
                <div className="w-10 h-6 bg-green-500 rounded-full relative cursor-pointer">
                  <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-1 shadow-sm"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Inventory */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden h-full">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2">
                <Package className="w-5 h-5 text-gray-500" />
                Active Inventory
              </h2>
              <button className="px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg text-sm font-medium transition-colors">
                + Add Item
              </button>
            </div>
            <div className="p-0">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500">
                    <th className="p-4 font-medium">Product Name</th>
                    <th className="p-4 font-medium">Price</th>
                    <th className="p-4 font-medium">Stock</th>
                    <th className="p-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {inventory.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="p-4">
                        <p className="font-medium text-sm text-gray-900">{item.name}</p>
                        <p className="text-xs text-gray-500 truncate max-w-xs">{item.description}</p>
                      </td>
                      <td className="p-4 text-sm font-medium">${item.price}</td>
                      <td className="p-4 text-sm">{item.stock} units</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${item.stock > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {item.stock > 0 ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {inventory.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-gray-500 text-sm">
                        No inventory found. Forward an image and voice note to the wuha Admin chat to add stock.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
