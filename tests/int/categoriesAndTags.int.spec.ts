import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'
import { seedAll } from '@/seed/index'

let payload: Payload

describe('Categories and Tags Collections & Relationships', () => {
  let seededData: Awaited<ReturnType<typeof seedAll>>
  let adminUser: any
  let pmUser: any
  let devUser: any

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    seededData = await seedAll(payload)

    adminUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      overrideAccess: true,
    })

    pmUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['pm@zoroflow.com'],
      overrideAccess: true,
    })

    devUser = await payload.findByID({
      collection: 'users',
      id: seededData.users['dev@zoroflow.com'],
      overrideAccess: true,
    })
  })

  describe('Categories Collection', () => {
    it('denies unauthenticated requests to read categories', async () => {
      await expect(
        payload.find({
          collection: 'categories',
          user: null as any,
          overrideAccess: false,
        })
      ).rejects.toThrow()
    })

    it('verifies default workspace categories are seeded correctly', async () => {
      const categories = await payload.find({
        collection: 'categories',
        user: adminUser,
        overrideAccess: false,
      })

      expect(categories.totalDocs).toBeGreaterThanOrEqual(6)
      const slugs = categories.docs.map((c) => c.slug)
      expect(slugs).toContain('engineering')
      expect(slugs).toContain('product-design')
      expect(slugs).toContain('marketing-sales')
      expect(slugs).toContain('operations')
      expect(slugs).toContain('bug-defect')
      expect(slugs).toContain('feature')
    })

    it('allows Project Manager to create a new category with auto-generated slug', async () => {
      const cat = await payload.create({
        collection: 'categories',
        data: {
          name: 'Customer Success',
          color: '#14B8A6',
          description: 'Client onboarding and retention projects',
          applicableTo: 'all',
        } as any,
        user: pmUser,
        overrideAccess: false,
      })

      expect(cat.id).toBeDefined()
      expect(cat.name).toBe('Customer Success')
      expect(cat.slug).toBe('customer-success')
      expect(cat.color).toBe('#14B8A6')
      expect(cat.applicableTo).toBe('all')
    })

    it('enforces unique slugs for categories', async () => {
      await expect(
        payload.create({
          collection: 'categories',
          data: {
            name: 'Duplicate Engineering',
            slug: 'engineering',
            color: '#000000',
            applicableTo: 'all',
          },
          user: adminUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()
    })

    it('allows updating an existing category', async () => {
      const created = await payload.create({
        collection: 'categories',
        data: {
          name: 'Temporary Category',
          slug: `temp-cat-${Date.now()}`,
          color: '#AAAAAA',
          applicableTo: 'projects',
        },
        user: adminUser,
        overrideAccess: false,
      })

      const updated = await payload.update({
        collection: 'categories',
        id: created.id,
        data: {
          color: '#BBBBBB',
          description: 'Updated description',
        },
        user: pmUser,
        overrideAccess: false,
      })

      expect(updated.color).toBe('#BBBBBB')
      expect(updated.description).toBe('Updated description')
    })
  })

  describe('Tags Collection', () => {
    it('denies unauthenticated requests to read tags', async () => {
      await expect(
        payload.find({
          collection: 'tags',
          user: null as any,
          overrideAccess: false,
        })
      ).rejects.toThrow()
    })

    it('verifies default workspace tags are seeded correctly', async () => {
      const tags = await payload.find({
        collection: 'tags',
        user: adminUser,
        limit: 100,
        overrideAccess: false,
      })

      expect(tags.totalDocs).toBeGreaterThanOrEqual(10)
      const slugs = tags.docs.map((t) => t.slug)
      expect(slugs).toContain('rbac')
      expect(slugs).toContain('security')
      expect(slugs).toContain('backend')
      expect(slugs).toContain('frontend')
      expect(slugs).toContain('ui-ux')
    })

    it('allows Developer to create a new tag with auto-generated slug', async () => {
      const tag = await payload.create({
        collection: 'tags',
        data: {
          name: 'Hotfix',
          color: '#DC2626',
          description: 'Critical hotfixes for production',
          applicableTo: 'tasks',
        } as any,
        user: devUser,
        overrideAccess: false,
      })

      expect(tag.id).toBeDefined()
      expect(tag.name).toBe('Hotfix')
      expect(tag.slug).toBe('hotfix')
      expect(tag.applicableTo).toBe('tasks')
    })

    it('enforces unique slugs for tags', async () => {
      await expect(
        payload.create({
          collection: 'tags',
          data: {
            name: 'Duplicate Security',
            slug: 'security',
            color: '#000000',
            applicableTo: 'all',
          },
          user: adminUser,
          overrideAccess: false,
        })
      ).rejects.toThrow()
    })
  })

  describe('Projects with Categories and Tags', () => {
    it('verifies seeded projects have category and tags relationships populated', async () => {
      const project = await payload.find({
        collection: 'projects',
        where: { slug: { equals: 'zoroflow-core' } },
        depth: 1,
        overrideAccess: true,
      })

      expect(project.docs.length).toBe(1)
      const coreProject = project.docs[0]

      // Category verification
      expect(coreProject.category).toBeDefined()
      expect(typeof coreProject.category).toBe('object')
      expect((coreProject.category as any)?.slug).toBe('engineering')

      // Tags verification
      expect(coreProject.tags).toBeDefined()
      expect(Array.isArray(coreProject.tags)).toBe(true)
      const tagSlugs = (coreProject.tags as any[]).map((t) => (typeof t === 'object' ? t.slug : t))
      expect(tagSlugs).toContain('rbac')
    })

    it('allows creating a new project with category and tags', async () => {
      const engCategory = await payload.find({
        collection: 'categories',
        where: { slug: { equals: 'engineering' } },
        overrideAccess: true,
      })
      const rbacTag = await payload.find({
        collection: 'tags',
        where: { slug: { equals: 'rbac' } },
        overrideAccess: true,
      })
      const backendTag = await payload.find({
        collection: 'tags',
        where: { slug: { equals: 'backend' } },
        overrideAccess: true,
      })

      const newProject = await payload.create({
        collection: 'projects',
        data: {
          title: 'API Gateway Modernization',
          slug: `api-gateway-${Date.now()}`,
          status: 'planning',
          priority: 'high',
          owner: pmUser.id,
          category: engCategory.docs[0].id,
          tags: [rbacTag.docs[0].id, backendTag.docs[0].id],
        },
        user: pmUser,
        overrideAccess: false,
      })

      expect(newProject.id).toBeDefined()
      expect(newProject.title).toBe('API Gateway Modernization')

      // Fetch with depth 1
      const fetched = await payload.findByID({
        collection: 'projects',
        id: newProject.id,
        depth: 1,
        user: pmUser,
        overrideAccess: false,
      })

      expect((fetched.category as any)?.slug).toBe('engineering')
      expect(Array.isArray(fetched.tags)).toBe(true)
      expect((fetched.tags as any[])?.length).toBe(2)
      const fetchedTagSlugs = (fetched.tags as any[]).map((t) => t.slug)
      expect(fetchedTagSlugs).toContain('rbac')
      expect(fetchedTagSlugs).toContain('backend')
    })

    it('allows querying projects by category relationship', async () => {
      const engCat = await payload.find({
        collection: 'categories',
        where: { slug: { equals: 'engineering' } },
        overrideAccess: true,
      })

      const engProjects = await payload.find({
        collection: 'projects',
        where: {
          category: { equals: engCat.docs[0].id },
        },
        user: adminUser,
        overrideAccess: false,
      })

      expect(engProjects.totalDocs).toBeGreaterThanOrEqual(1)
      const slugs = engProjects.docs.map((p) => p.slug)
      expect(slugs).toContain('zoroflow-core')
    })
  })

  describe('Tasks with Categories and Tags', () => {
    it('verifies seeded tasks have category and tags relationships populated', async () => {
      const task = await payload.find({
        collection: 'tasks',
        where: { slug: { equals: 'setup-dynamic-rbac-schema' } },
        depth: 1,
        overrideAccess: true,
      })

      expect(task.docs.length).toBe(1)
      const rbacTask = task.docs[0]

      // Category verification
      expect(rbacTask.category).toBeDefined()
      expect(typeof rbacTask.category).toBe('object')
      expect((rbacTask.category as any)?.slug).toBe('engineering')

      // Tags verification
      expect(rbacTask.tags).toBeDefined()
      expect(Array.isArray(rbacTask.tags)).toBe(true)
      const tagSlugs = (rbacTask.tags as any[]).map((t) => (typeof t === 'object' ? t.slug : t))
      expect(tagSlugs).toContain('rbac')
      expect(tagSlugs).toContain('security')
    })

    it('allows creating a new task with category and tags', async () => {
      const featCat = await payload.find({
        collection: 'categories',
        where: { slug: { equals: 'feature' } },
        overrideAccess: true,
      })
      const frontendTag = await payload.find({
        collection: 'tags',
        where: { slug: { equals: 'frontend' } },
        overrideAccess: true,
      })

      const newTask = await payload.create({
        collection: 'tasks',
        data: {
          title: 'Implement Category Filtering UI',
          slug: `category-filter-ui-${Date.now()}`,
          status: seededData.taskStatuses['todo'] as number,
          priority: 'medium',
          assignee: devUser.id,
          createdBy: devUser.id,
          category: featCat.docs[0].id,
          tags: [frontendTag.docs[0].id],
        },
        user: devUser,
        overrideAccess: false,
      })

      expect(newTask.id).toBeDefined()

      // Fetch with depth 1
      const fetched = await payload.findByID({
        collection: 'tasks',
        id: newTask.id,
        depth: 1,
        user: devUser,
        overrideAccess: false,
      })

      expect((fetched.category as any)?.slug).toBe('feature')
      expect(Array.isArray(fetched.tags)).toBe(true)
      expect((fetched.tags as any[])[0]?.slug).toBe('frontend')
    })

    it('allows querying tasks by tag relationship', async () => {
      const rbacTag = await payload.find({
        collection: 'tags',
        where: { slug: { equals: 'rbac' } },
        overrideAccess: true,
      })

      const tasksWithRbac = await payload.find({
        collection: 'tasks',
        where: {
          tags: { contains: rbacTag.docs[0].id },
        },
        user: adminUser,
        overrideAccess: false,
      })

      expect(tasksWithRbac.totalDocs).toBeGreaterThanOrEqual(1)
      const slugs = tasksWithRbac.docs.map((t) => t.slug)
      expect(slugs).toContain('setup-dynamic-rbac-schema')
    })
  })
})
