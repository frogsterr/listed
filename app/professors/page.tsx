import ProfessorCard from '@/components/ProfessorCard'
import { professorsWithStats } from '@/lib/professor-stats'

export default async function ProfessorsPage() {
  const professors = await professorsWithStats()
  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="text-lg font-bold text-gray-900 mb-4">All Professors</h1>
      <div className="flex flex-col gap-2">
        {professors.map(prof => <ProfessorCard key={prof.id} professor={prof} />)}
      </div>
    </div>
  )
}
