import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

/** Canonical entry point for the Almfrje custom domain. */
export default async function RootPage() {
  // النطاق الفرعي لحاسبة التكاليف : يُحوَّل إلى ملفها الثابت /costs/
  const host = ((await headers()).get('host') || '').toLowerCase().split(':')[0];
  if (host === 'co.alaoufi.me') redirect('/costs/');
  redirect('/almfrje/');
}
