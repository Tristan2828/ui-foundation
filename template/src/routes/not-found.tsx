// An address no route matches: inside the shell, so the sidebar stays and
// signing in is still asked first. Without it, React Router shows its own
// stock error page.
import { FileQuestionIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@tristan2828/ui-foundation/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@tristan2828/ui-foundation/ui/empty'

export function NotFoundRoute() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileQuestionIcon />
        </EmptyMedia>
        <h1 className="sr-only">Page not found</h1>
        <EmptyTitle>Page not found</EmptyTitle>
        <EmptyDescription>There’s nothing at this address.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="sm" nativeButton={false} render={<Link to="/" />}>
          Go to Home
        </Button>
      </EmptyContent>
    </Empty>
  )
}
