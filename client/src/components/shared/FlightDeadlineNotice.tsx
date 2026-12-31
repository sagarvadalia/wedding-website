import { Plane } from 'lucide-react';

/** End of February 10, 2027, in the visitor's local time. */
const DEADLINE_END = new Date(2027, 1, 11);

export function FlightDeadlineNotice({ className = '' }: { className?: string }) {
  const passed = new Date() >= DEADLINE_END;

  return (
    <div role="note" className={`flex items-start gap-3 rounded-lg border-2 border-gold bg-gold/10 p-4 text-left ${className}`}>
      <Plane className="w-6 h-6 text-gold shrink-0 mt-0.5" />
      <div className="text-ocean-deep">
        <p className="font-heading text-lg">
          {passed ? "Haven't sent your flight details?" : 'Send your flight details by Wednesday, February 10'}
        </p>
        <p className="text-sm">
          {passed
            ? 'The February 10 deadline has passed. Please contact Indian Destination Wedding as soon as possible so they can arrange your airport transfer.'
            : "Indian Destination Wedding needs your arrival and departure flights to book your ride to and from the resort. Booking your room doesn't send them your flights. Use the flight form they gave you, or contact them if you can't find it."}
        </p>
      </div>
    </div>
  );
}
