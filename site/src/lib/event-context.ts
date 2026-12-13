import { createContext, useContext } from 'react'
import type { EventData } from './data.ts'

/** The event whose page is open, for components deep in it (team logos renamed for an event). */
export const OpenEvent = createContext<EventData | undefined>(undefined)

export function useOpenEvent(): EventData | undefined {
  return useContext(OpenEvent)
}
