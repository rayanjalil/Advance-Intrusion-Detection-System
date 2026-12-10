// Shared, non-reactive state read every frame by the 3D scene.
// f    = scroll position expressed as a chapter index (0 = hero ... 7 = end)
// dive = 0..1, used for the final "enter the command center" camera dive
export const story = { f: 0, dive: 0 }
