import { redirect } from 'next/navigation';
import { currentUser, needsSetup } from '@/features/auth/server/auth';
import { snapshot } from '@/features/administration/server/manage';
import { Login } from '@/features/auth/components/login';
import { InstructorStudio } from '@/features/instructor/components/instructor-studio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function InstructorPage() {
  const user = await currentUser();
  if (!user) {
    return <Login setup={await needsSetup()} />;
  }

  // Solo administradores y docentes tienen acceso al Studio
  if (user.role !== 'admin' && user.role !== 'teacher') {
    redirect('/');
  }

  const data = await snapshot(user);

  return <InstructorStudio initialSnapshot={data} user={user} />;
}
