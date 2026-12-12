// Wireless Mouse (id 1) as the mocks seed it (src/mocks/data.ts), for
// overrides that replace its GET or a page of the list.
export const WIRELESS_MOUSE = {
  id: 1,
  name: 'Wireless Mouse',
  categoryId: 1,
  status: 'active',
  availableFrom: '2026-01-15T00:00:00Z',
  assigneeEmail: 'alice@example.com',
  price: '24.99',
  description: 'A basic wireless mouse.',
  tags: ['fragile'],
  inStock: true,
  extraCategoryIds: [3],
  checklist: [
    { text: 'Charge the battery', done: true },
    { text: 'Pair the receiver', done: false },
  ],
  pairings: [
    { categoryId: 3, note: 'Desk sets' },
    { categoryId: 2, note: '' },
  ],
  checklistState: 'open',
}
