// Who a thing drawn by hand in a test is, said as a holo text says it: its name in the text, the fence the text puts it in (null: none)
// and, when its place is not the text's, where that place is fixed. For the tests that draw a page by hand.
export const named = (name, fence = null, placed = undefined) => ({ name, fence, placed });
