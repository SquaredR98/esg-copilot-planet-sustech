/**
 * Admin dashboard (assignment 3.4 G) — TODO Day 3:
 *  - data sets and versions; training jobs with status, time and cost; model
 *    versions with scores
 *  - chat usage: questions/day, response times, not-found rate, feedback, AI
 *    cost
 *  - per-answer trace: version used, sources found, checks performed, time
 *    taken
 */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-5xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>Admin dashboard</CardTitle>
          <CardDescription>
            Usage, cost, errors, training jobs and model scores.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          TODO (Day 3)
        </CardContent>
      </Card>
    </div>
  );
}
