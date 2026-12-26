import ProfessorCard from '@/components/ProfessorCard'
import { professorsWithStats } from '@/lib/professor-stats'

export default async function TopProfessorsSection() {
  const ranked = (await professorsWithStats())
    .filter(prof => prof.review_count >= 3)
    .sort((a, b) => b.avg_overall - a.avg_overall)
    .slice(0, 5)

  if (ranked.length === 0) return null

  return (
    <div>
      <h2 className="text-xs font-bold text-primary uppercase tracking-widest mb-3">
        🏆 Top Professors
      </h2>
      <div className="flex flex-col gap-2">
        {ranked.map(prof => <ProfessorCard key={prof.id} professor={prof} />)}
      </div>
    </div>
  )
}
