import createMDX from '@next/mdx'

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

// MDX for the X-Ray writeup (app/mocap): tables, maths, heading ids
const withMDX = createMDX({
  options: {
    remarkPlugins: ['remark-gfm', 'remark-math'],
    rehypePlugins: ['rehype-slug', ['rehype-katex', { strict: false }]],
  },
})

export default withMDX(nextConfig)
