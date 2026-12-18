import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import EventList, { AppHeader, useEvents } from '@/components/EventList';
import EventDetail from '@/components/EventDetail';
import EventForm from '@/components/EventForm';

export default function App() {
  const { events, loading, loadError, load } = useEvents();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreatePage, setShowCreatePage] = useState(false);
  const [myEmail, setMyEmail] = useState<string | null>(() => localStorage.getItem('rsvp:email'));

  const refresh = useCallback(() => {
    load();
  }, [load]);

  const handleChanged = useCallback(
    (email?: string) => {
      if (email) {
        setMyEmail(email);
        localStorage.setItem('rsvp:email', email);
      }
      refresh();
    },
    [refresh]
  );

  const goBack = () => {
    setSelectedId(null);
    setShowCreatePage(false);
  };

  const openCreate = () => {
    setSelectedId(null);
    setShowCreatePage(true);
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <AppHeader onNewEvent={openCreate} />

      {showCreatePage ? (
        <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-stone-900">Create an event</h2>
          <p className="mt-1 text-sm text-stone-500">Fill in the details — guests can RSVP right away.</p>
          <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
            <EventForm onDone={() => { setShowCreatePage(false); refresh(); }} onCancel={goBack} />
          </div>
        </main>
      ) : selectedId ? (
        <main className="px-4 py-8 sm:px-6">
          <EventDetail
            eventId={selectedId}
            myEmail={myEmail}
            onBack={goBack}
            onChanged={handleChanged}
            onDeleted={goBack}
          />
        </main>
      ) : (
        <EventList
          events={events}
          loading={loading}
          loadError={loadError}
          myEmail={myEmail}
          onRetry={refresh}
          onOpen={setSelectedId}
          onDeleted={(id) => {
            setSelectedId((current) => (current === id ? null : current));
            refresh();
          }}
          onCreated={refresh}
        />
      )}

      <button
        onClick={openCreate}
        aria-label="New event"
        className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-teal-600 text-white shadow-lg transition-all hover:scale-105 hover:bg-teal-700 sm:hidden"
      >
        <Plus className="h-5 w-5" />
      </button>
    </div>
  );
}
