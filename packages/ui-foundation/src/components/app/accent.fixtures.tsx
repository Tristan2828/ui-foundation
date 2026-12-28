import type { Meta, StoryObj } from '@/fixtures/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { Accent } from './accent'
import { Notice } from './notice'

// Section accents on a desk screen (design-language.md "Section accents"):
// a card in the red beside the same card in the app's own colour, and one
// inside the red that keeps it. The menus, popover and dialog are opened in
// e2e/tv-accent.spec.ts.

function Parts({ name }: { name: string }) {
  return (
    <>
      <CardHeader>
        <CardTitle>{name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3">
        <Progress value={60} aria-label={`${name} progress`} className="w-full" />
        <div className="flex flex-wrap gap-2">
          <Button>Save</Button>
          <Button variant="destructive">Delete</Button>
          <Button variant="link">See all</Button>
          <Badge variant="destructive">Stopped</Badge>
          <Badge variant="tinted-destructive">Late</Badge>
        </div>
        <Input aria-label={`${name} name`} aria-invalid defaultValue="Taken" />
        <Notice tone="destructive" title="Couldn't save">
          The name is taken.
        </Notice>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Rename</DropdownMenuItem>
              <DropdownMenuItem variant="destructive">Remove</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>Popover</PopoverTrigger>
            <PopoverContent>
              <Button>Apply</Button>
            </PopoverContent>
          </Popover>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Dialog</DialogTrigger>
            <DialogContent size="confirm">
              <DialogHeader>
                <DialogTitle>Delete the list?</DialogTitle>
                <DialogDescription>It leaves every page.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="destructive">Delete</Button>
                <Button>Archive</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </>
  )
}

const meta: Meta = {
  title: 'App/Accent',
}

export default meta

export const Cards: StoryObj = {
  render: () => (
    <div className="grid max-w-5xl gap-4 md:grid-cols-3">
      <Card data-testid="own">
        <Parts name="Own" />
      </Card>
      <Accent accent="red" render={<Card data-testid="red" />}>
        <Parts name="Red" />
      </Accent>
      <Accent accent="red">
        <Accent accent="app" render={<Card data-testid="kept" />}>
          <Parts name="Kept" />
        </Accent>
      </Accent>
    </div>
  ),
}
