import { renderHook, waitFor } from '@testing-library/react'
import { runJournalCopy } from '../data/tracking'
import { currentAccount } from '../sync/auth'
import { useJournalCopy } from './useJournalCopy'

vi.mock('../data/tracking', () => ({ runJournalCopy: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../sync/auth', () => ({ syncConfigured: true, currentAccount: vi.fn() }))

describe('useJournalCopy', () => {
  beforeEach(() => vi.mocked(runJournalCopy).mockClear())

  it('copies at launch without a OneDrive account', async () => {
    vi.mocked(currentAccount).mockResolvedValue(null)
    renderHook(() => useJournalCopy())
    await waitFor(() => expect(runJournalCopy).toHaveBeenCalledTimes(1))
  })

  it('leaves the copy to the sync when an account is signed in', async () => {
    vi.mocked(currentAccount).mockResolvedValue({ username: 'moi' } as Awaited<ReturnType<typeof currentAccount>>)
    renderHook(() => useJournalCopy())
    await new Promise((r) => setTimeout(r, 20))
    expect(runJournalCopy).not.toHaveBeenCalled()
  })
})
