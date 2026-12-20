import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, LayoutDashboard, MessageSquare, Send, ShieldAlert, Zap } from 'lucide-react';
import { chatApi, dealsApi } from '@/api/endpoints';
import { getStoredTokens, WS_BASE_URL } from '@/api/client';
import { DashboardShell, type SidebarLink } from '@/components/DashboardShell';
import { useAuth } from '@/context/AuthContext';
import { useBuyerLinks } from '@/pages/ProfilePage';
import type { ChatMessage, ChatRoom } from '@/types/api';

export function ChatWorkspacePage() {
  const { user } = useAuth();
  const buyerLinks = useBuyerLinks();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [body, setBody] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [piiAlert, setPiiAlert] = useState<{ message: string; reasons: string[] } | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const links: SidebarLink[] =
    user?.role === 'seller'
      ? [{ label: 'Seller Dashboard', to: '/seller/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> }, ...buyerLinks]
      : buyerLinks;

  useEffect(() => {
    chatApi.listRooms().then((list) => {
      setRooms(list);
      const qRoom = searchParams.get('room');
      if (qRoom) {
        const found = list.find((r) => String(r.id) === qRoom);
        if (found) setActiveRoom(found);
      } else if (list.length > 0) {
        setActiveRoom(list[0]);
      }
    });
  }, []);

  useEffect(() => {
    if (!activeRoom) return;
    setPiiAlert(null);
    chatApi.listMessages(activeRoom.id).then(setMessages);

    const tokens = getStoredTokens();
    if (!tokens?.access) return;

    const ws = new WebSocket(`${WS_BASE_URL}/ws/chat/${activeRoom.id}/?token=${tokens.access}`);
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === 'message') {
          setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
        } else if (data.type === 'pii_blocked') {
          setPiiAlert({
            message: 'Sharing phone numbers, emails, UPI IDs, or physical addresses is blocked until the deal is confirmed.',
            reasons: data.reasons || [],
          });
        }
      } catch {
        // ignore
      }
    };
    wsRef.current = ws;
    return () => ws.close();
  }, [activeRoom?.id]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !body.trim()) return;
    setPiiAlert(null);

    try {
      const msg = await chatApi.sendMessage(activeRoom.id, body.trim());
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setBody('');
    } catch (err: any) {
      if (err.code === 'PII_BLOCKED') {
        setPiiAlert({ message: err.message, reasons: err.reasons || [] });
      } else {
        setPiiAlert({ message: err.message, reasons: [] });
      }
    }
  };

  const handleMakeDeal = async () => {
    if (!activeRoom) return;
    try {
      const deal = await dealsApi.create({
        vehicle_id: activeRoom.vehicle,
        deal_type: offerPrice ? 'NEGOTIATED' : 'INSTANT_BUY',
        offered_price: offerPrice || undefined,
      });
      navigate(`/buyer/deals?deal=${deal.id}`);
    } catch (err: any) {
      setPiiAlert({ message: err.message, reasons: [] });
    }
  };

  return (
    <DashboardShell title="Negotiation Chat" subtitle="ML-protected chat — contact details unlock after deal acceptance" links={links}>
      <div className="grid h-[74vh] min-h-[480px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-12">
        {/* Left Rooms List matching MultiVendorX layout */}
        <div className="border-b border-slate-200 md:col-span-4 md:border-b-0 md:border-r">
          <div className="border-b border-slate-100 px-4 py-3 font-bold text-slate-900">Conversations</div>
          <div className="custom-scrollbar h-full overflow-y-auto divide-y divide-slate-100">
            {rooms.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No active chats yet. Open any car detail page to negotiate with a seller.
              </div>
            ) : (
              rooms.map((r) => {
                const peer = r.buyer === user?.id ? r.seller_username : r.buyer_username;
                const active = activeRoom?.id === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => setActiveRoom(r)}
                    className={`w-full px-4 py-3.5 text-left transition ${
                      active ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{peer}</span>
                      <span className="text-[10px] font-semibold text-blue-600">#{r.id}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">{r.vehicle_title}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Window */}
        <div className="flex flex-col md:col-span-8">
          {!activeRoom ? (
            <div className="flex flex-1 flex-col items-center justify-center text-slate-400">
              <MessageSquare className="mb-2 h-10 w-10" />
              <p className="text-sm font-medium">Select a conversation to start negotiating</p>
            </div>
          ) : (
            <>
              {/* Pinned Vehicle Deal Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
                <div>
                  <div className="text-sm font-extrabold text-slate-900">{activeRoom.vehicle_title}</div>
                  <div className="text-xs text-slate-500">
                    Buyer: {activeRoom.buyer_username} · Seller: {activeRoom.seller_username}
                  </div>
                </div>
                {activeRoom.buyer === user?.id && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      placeholder="Offer ₹"
                      className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={handleMakeDeal}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Zap className="h-3.5 w-3.5" /> Confirm Deal
                    </button>
                  </div>
                )}
              </div>

              {/* ML PII Guardrail Alert */}
              {piiAlert && (
                <div className="m-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                  <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-600" />
                  <div>
                    <div className="font-bold">Message Blocked by CarLelo ML Guardrail</div>
                    <p>{piiAlert.message}</p>
                    {piiAlert.reasons.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {piiAlert.reasons.map((reason) => (
                          <span key={reason} className="rounded bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                            {reason}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Messages */}
              <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto p-5">
                <div className="mx-auto mb-3 flex max-w-md items-center justify-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  Phone numbers, emails & addresses are blocked until Deal Unlock.
                </div>

                {messages.map((m) => {
                  const mine = m.sender === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          mine ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-900'
                        }`}
                      >
                        {!mine && <div className="mb-0.5 text-[10px] font-bold opacity-70">{m.sender_username}</div>}
                        <p>{m.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Input */}
              <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-200 p-4">
                <input
                  type="text"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Type your negotiation message..."
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
                >
                  <Send className="h-4 w-4" /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
