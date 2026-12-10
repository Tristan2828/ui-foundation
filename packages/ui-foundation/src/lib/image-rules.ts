// The app's image rules, set once (`FoundationProviders images`): the
// types ImageField takes and its size limit. A field's own `accept` and
// `maxSize` override them.
import { createContext, useContext } from 'react'
import type { ImageFileRules } from './image-file'

export const ImageRulesContext = createContext<ImageFileRules>({})

export function useImageRules(): ImageFileRules {
  return useContext(ImageRulesContext)
}
