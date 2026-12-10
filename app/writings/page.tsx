import { redirect } from "next/navigation"

// The list of posts is a section on the home page while there are only a few of them.
// This address stays so old links land there; the page comes back at about three posts.
export default function WritingsPage() {
  redirect("/#writings")
}
