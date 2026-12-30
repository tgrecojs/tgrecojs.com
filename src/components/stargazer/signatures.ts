// A type signature for each post, shown in the reader's Info pane and by `:t`
// in the terminal. These are first drafts written from each post's title and description,
// for the author to rewrite: if the idea is kept, the line belongs in the post's own
// frontmatter. A post with no entry shows no signature.
import type { Post } from '../../lib/posts';

const signatures: Record<string, string> = {
  'ai-engineering/rag-pipeline-pt1': 'ragPipeline :: Filing -> Question -> Either InsufficientEvidence CitedAnswer',
  'curried-functions-in-typescript': 'curry :: ((a, b) -> c) -> a -> b -> c',
  'fun-with-functors': 'fmap :: Functor f => (a -> b) -> f a -> f b',
  'function-composition': 'compose2 :: (b -> c) -> (a -> b) -> a -> c',
  'functional-programming-101': 'pipe :: [a -> a] -> a -> a',
  'functional-with-types-pt-4-validation-results': 'validate :: String -> Result String String',
  'functional-with-types-pt-5-a-validator-factory': 'validator :: [Rule] -> String -> Result String String',
  'generics-in-typescript': 'identity :: a -> a',
  'getting-into-flow': 'flow :: Challenge -> Skill -> Maybe Focus',
  'prevent-impossible-states-pt-1-union-types': 'data ContactDetails = Email | Phone | Both',
  'prevent-impossible-states-pt-2-state-transitions': 'transition :: State -> Event -> State',
  'prevent-impossible-states-pt-3-a-ui-driven-by-state': 'view :: State -> UI',
  'setting-up-holepunch-kb': 'ask :: KnowledgeBase -> Question -> Context',
  telescope: 'stargaze :: Telescope -> NightSky -> Wonder',
  'ts-sandbox-fixture': 'fixture :: Sandbox -> TS2322',
  'variadic-functions-in-typescript': 'pipe :: (a -> b) -> (b -> c) -> … -> (y -> z) -> a -> z',
};

export const signatureOf = (post: Post): string | undefined => signatures[post.id];
