/* global hexo */

'use strict';

const pagination = require('hexo-pagination');
const { slugize } = require('hexo-util');

/**
 * Normalize special_sections configuration from theme config.
 * @param {Object} [ctx]
 * @returns {Array<{name: string, path: string, per_page: number}>}
 */
function getSpecialSections(ctx) {
  const app = ctx && ctx.config ? ctx : hexo;
  const themeConfig = (app.theme && app.theme.config) || {};
  const fallbackThemeConfig = (app.config && app.config.theme_config) || {};
  const raw = themeConfig.special_sections !== undefined
    ? themeConfig.special_sections
    : fallbackThemeConfig.special_sections;

  if (!Array.isArray(raw)) return [];

  const cfgPerPage = app.config && app.config.per_page != null ? Number(app.config.per_page) : 10;
  const defaultPerPage = Number.isFinite(cfgPerPage) && cfgPerPage >= 0 ? cfgPerPage : 10;
  const sections = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const name = item.name != null ? String(item.name).trim() : '';
    const path = item.path != null ? String(item.path).trim().replace(/^\/+|\/+$/g, '') : '';
    if (!name || !path) continue;

    const rawPerPage = item.per_page;
    let perPage = defaultPerPage;
    if (rawPerPage !== undefined && rawPerPage !== null && rawPerPage !== '') {
      const parsed = Number(rawPerPage);
      if (Number.isFinite(parsed) && parsed >= 0) {
        perPage = parsed;
      }
    }

    sections.push({
      name,
      path,
      per_page: perPage
    });
  }

  return sections;
}

/**
 * Return the matching special section for a post, or null if it is a regular post.
 * @param {Object} post
 * @param {Array} [sections]
 * @returns {{name: string, path: string, per_page: number}|null}
 */
function getPostSection(post, sections) {
  if (!post || !post.categories) return null;
  const list = Array.isArray(sections) ? sections : getSpecialSections();
  if (!list.length) return null;

  const catNames = new Set();
  if (typeof post.categories.forEach === 'function') {
    post.categories.forEach(c => {
      if (c && c.name) catNames.add(c.name);
    });
  }

  for (const section of list) {
    if (catNames.has(section.name)) return section;
  }

  return null;
}

/**
 * Compute a URL-safe category slug matching Hexo's category_map + slugize behavior.
 * @param {string} name
 * @returns {string}
 */
function getCategorySlug(name) {
  const map = (hexo.config && hexo.config.category_map) || {};
  const mapped = map[name] || name;
  const slug = slugize(String(mapped), {
    transform: hexo.config && hexo.config.filename_case
  });
  return slug || encodeURIComponent(String(mapped));
}

/**
 * Return deduplicated subcategory descriptors for a post within a special section.
 * @param {Object} post
 * @param {{name: string, path: string, per_page: number}} [section]
 * @returns {Array<{name: string, slug: string, path: string}>}
 */
function getPostSubcategories(post, section) {
  if (!post || !post.categories) return [];
  const sec = section || getPostSection(post);
  if (!sec) return [];

  const result = [];
  const seen = new Set();
  if (typeof post.categories.forEach === 'function') {
    post.categories.forEach(c => {
      if (!c || !c.name || c.name === sec.name || seen.has(c.name)) return;
      seen.add(c.name);
      const slug = getCategorySlug(c.name);
      if (!slug) return;
      result.push({
        name: c.name,
        slug,
        path: `${sec.path}/${slug}/`
      });
    });
  }

  return result;
}

/**
 * Check whether a Hexo Category is a special section root or descends from one.
 * @param {Object} category
 * @param {Set<string>} sectionNameSet
 * @param {Object} categoryModel
 * @returns {boolean}
 */
function isSpecialCategory(category, sectionNameSet, categoryModel) {
  let current = category;
  const visited = new Set();

  while (current) {
    if (sectionNameSet.has(current.name)) return true;
    if (!current.parent) break;
    const key = String(current._id || current.name);
    if (visited.has(key)) break;
    visited.add(key);
    current = categoryModel.findById(current.parent);
  }

  return false;
}

function compareNames(a, b) {
  if (a.name < b.name) return -1;
  if (a.name > b.name) return 1;
  return 0;
}

function filterRegularPosts(posts, sections) {
  return posts.filter(post => !getPostSection(post, sections));
}

// Expose helpers for other theme scripts (e.g. search-index.js)
hexo._parchmentSpecialSections = {
  getSpecialSections,
  getPostSection,
  getPostSubcategories
};

// 1. Wrap index generator to exclude special section posts
const origIndexGenerator = hexo.extend.generator.get('index');
if (typeof origIndexGenerator === 'function') {
  hexo.extend.generator.register('index', function (locals) {
    const sections = getSpecialSections(this);
    const regularPosts = filterRegularPosts(locals.posts, sections);
    return origIndexGenerator.call(this, { ...locals, posts: regularPosts });
  });
}

// 2. Wrap archive generator to exclude special section posts
const origArchiveGenerator = hexo.extend.generator.get('archive');
if (typeof origArchiveGenerator === 'function') {
  hexo.extend.generator.register('archive', function (locals) {
    const sections = getSpecialSections(this);
    const regularPosts = filterRegularPosts(locals.posts, sections);
    return origArchiveGenerator.call(this, { ...locals, posts: regularPosts });
  });
}

// 3. Override category generator to exclude special section categories and posts
hexo.extend.generator.register('category', function (locals) {
  const config = this.config;
  const catConfig = config.category_generator || {};
  const perPage = catConfig.per_page !== undefined ? catConfig.per_page : (config.per_page != null ? config.per_page : 10);
  const paginationDir = config.pagination_dir || 'page';
  const orderBy = catConfig.order_by || '-date';

  const sections = getSpecialSections(this);
  const sectionNameSet = new Set(sections.map(s => s.name));
  const categoryModel = this.model('Category');

  return locals.categories.reduce((result, category) => {
    if (!category.length) return result;
    if (isSpecialCategory(category, sectionNameSet, categoryModel)) return result;

    const regularPosts = filterRegularPosts(category.posts, sections);
    if (!regularPosts.length) return result;

    const posts = regularPosts.sort(orderBy);
    const data = pagination(category.path, posts, {
      perPage,
      layout: ['category', 'archive', 'index'],
      format: paginationDir + '/%d/',
      data: {
        category: category.name
      }
    });

    return result.concat(data);
  }, []);
});

// 4. Override tag generator to exclude special section posts and orphan tags
hexo.extend.generator.register('tag', function (locals) {
  const config = this.config;
  const tagConfig = config.tag_generator || {};
  const perPage = tagConfig.per_page !== undefined ? tagConfig.per_page : (config.per_page != null ? config.per_page : 10);
  const paginationDir = config.pagination_dir || 'page';
  const orderBy = tagConfig.order_by || '-date';
  const sections = getSpecialSections(this);

  const regularTags = [];
  const pages = locals.tags.reduce((result, tag) => {
    if (!tag.length) return result;

    const regularPosts = filterRegularPosts(tag.posts, sections);
    if (!regularPosts.length) return result;

    regularTags.push(tag);
    const posts = regularPosts.sort(orderBy);
    const data = pagination(tag.path, posts, {
      perPage,
      layout: ['tag', 'archive', 'index'],
      format: paginationDir + '/%d/',
      data: {
        tag: tag.name
      }
    });

    return result.concat(data);
  }, []);

  if (tagConfig.enable_index_page) {
    let tagDir = config.tag_dir || 'tags';
    if (tagDir[tagDir.length - 1] !== '/') {
      tagDir += '/';
    }
    const regularPosts = filterRegularPosts(locals.posts, sections);
    pages.push({
      path: tagDir,
      layout: ['tag-index', 'tag', 'archive', 'index'],
      posts: regularPosts,
      data: {
        base: tagDir,
        total: 1,
        current: 1,
        current_url: tagDir,
        posts: regularPosts,
        prev: 0,
        prev_link: '',
        next: 0,
        next_link: '',
        tags: regularTags
      }
    });
  }

  return pages;
});

// 5. Override post generator so prev/next links stay strictly within each partition bucket
hexo.extend.generator.register('post', function (locals) {
  const sections = getSpecialSections(this);
  const allPosts = locals.posts.sort('-date').toArray();
  const buckets = new Map();
  buckets.set('__regular__', []);
  for (const section of sections) {
    buckets.set(section.path, []);
  }

  const routes = [];
  for (const post of allPosts) {
    const { path, layout } = post;
    if (!layout || layout === 'false') {
      routes.push({
        path,
        data: post.content
      });
      continue;
    }

    const section = getPostSection(post, sections);
    const bucketKey = section ? section.path : '__regular__';
    if (!buckets.has(bucketKey)) {
      buckets.set(bucketKey, []);
    }
    buckets.get(bucketKey).push(post);
  }

  for (const bucketPosts of buckets.values()) {
    const len = bucketPosts.length;
    for (let i = 0; i < len; i++) {
      const post = bucketPosts[i];
      post.prev = i > 0 ? bucketPosts[i - 1] : null;
      post.next = i < len - 1 ? bucketPosts[i + 1] : null;

      const layouts = ['post', 'page', 'index'];
      if (post.layout !== 'post') {
        layouts.unshift(post.layout);
      }
      post.__post = true;

      routes.push({
        path: post.path,
        layout: layouts,
        data: post
      });
    }
  }

  return routes;
});

// 6. Register special-sections generator for /<section.path>/ and /<section.path>/<subSlug>/
hexo.extend.generator.register('special-sections', function (locals) {
  const config = this.config;
  const paginationDir = (config.pagination_dir || 'page').replace(/^\/+|\/+$/g, '');
  const sections = getSpecialSections(this);
  const result = [];

  for (const section of sections) {
    const sectionPosts = locals.posts.filter(post => {
      const sec = getPostSection(post, sections);
      return sec && sec.path === section.path;
    }).sort('-date');

    const subMap = new Map();
    sectionPosts.forEach(post => {
      const subs = getPostSubcategories(post, section);
      const postKey = post._id || post.path;
      for (const sub of subs) {
        let entry = subMap.get(sub.slug);
        if (!entry) {
          entry = {
            name: sub.name,
            slug: sub.slug,
            path: sub.path,
            posts: [],
            postKeys: new Set()
          };
          subMap.set(sub.slug, entry);
        }
        if (!entry.postKeys.has(postKey)) {
          entry.postKeys.add(postKey);
          entry.posts.push(post);
        }
      }
    });

    const subEntries = Array.from(subMap.values()).sort(compareNames);
    const allSubs = subEntries.map(entry => ({
      name: entry.name,
      slug: entry.slug,
      path: entry.path,
      count: entry.posts.length
    }));

    const basePath = `${section.path}/`;
    if (sectionPosts.length === 0) {
      result.push({
        path: `${section.path}/index.html`,
        layout: ['special-section', 'archive', 'index'],
        data: {
          base: basePath,
          total: 1,
          current: 1,
          current_url: basePath,
          posts: [],
          prev: 0,
          prev_link: '',
          next: 0,
          next_link: '',
          title: section.name,
          total_posts: 0,
          special_section: section,
          special_subcategory: null,
          special_subcategories: []
        }
      });
    } else {
      const rootPages = pagination(basePath, sectionPosts, {
        perPage: section.per_page,
        layout: ['special-section', 'archive', 'index'],
        format: `${paginationDir}/%d/`,
        data: {
          title: section.name,
          total_posts: sectionPosts.length,
          special_section: section,
          special_subcategory: null,
          special_subcategories: allSubs
        }
      });
      result.push(...rootPages);
    }

    for (const entry of subEntries) {
      const subPosts = Reflect.construct(sectionPosts.constructor, [entry.posts]);
      const subMeta = {
        name: entry.name,
        slug: entry.slug,
        path: entry.path,
        count: entry.posts.length
      };
      const subPages = pagination(entry.path, subPosts, {
        perPage: section.per_page,
        layout: ['special-section', 'archive', 'index'],
        format: `${paginationDir}/%d/`,
        data: {
          title: `${entry.name} - ${section.name}`,
          total_posts: entry.posts.length,
          special_section: section,
          special_subcategory: subMeta,
          special_subcategories: allSubs
        }
      });
      result.push(...subPages);
    }
  }

  return result;
});

// 7. Register EJS Helpers
hexo.extend.helper.register('get_post_section', function (post) {
  return getPostSection(post);
});

hexo.extend.helper.register('get_post_subcategories', function (post, section) {
  return getPostSubcategories(post, section);
});

hexo.extend.helper.register('get_public_categories', function () {
  const sections = getSpecialSections();
  const sectionNameSet = new Set(sections.map(s => s.name));
  const categoryModel = hexo.model('Category');
  const categories = (this && this.site && this.site.categories) || hexo.locals.get('categories');
  if (!categories) return [];

  const publicCats = [];
  categories.forEach(cat => {
    if (!cat || !cat.length) return;
    if (isSpecialCategory(cat, sectionNameSet, categoryModel)) return;

    let regularCount = 0;
    if (cat.posts && typeof cat.posts.forEach === 'function') {
      cat.posts.forEach(post => {
        if (!getPostSection(post, sections)) {
          regularCount += 1;
        }
      });
    }
    if (regularCount === 0) return;

    publicCats.push({
      name: cat.name,
      path: cat.path,
      count: regularCount
    });
  });

  return publicCats.sort(compareNames);
});
