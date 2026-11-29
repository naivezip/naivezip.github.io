'use strict';

/* 生成 /search.json：全站文章的本地搜索索引 */

function strip(str) {
  return String(str || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<td[^>]*class="[^"]*gutter[^"]*"[^>]*>[\s\S]*?<\/td>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findPostSectionFallback(post) {
  var raw = hexo.theme.config && hexo.theme.config.special_sections;
  if (!Array.isArray(raw) || !raw.length || !post || !post.categories) return null;
  var catNames = post.categories.map(function (c) { return c && c.name; }).filter(Boolean);
  for (var i = 0; i < raw.length; i++) {
    var sec = raw[i];
    var name = sec && sec.name ? String(sec.name).trim() : '';
    if (name && catNames.indexOf(name) !== -1) {
      return { name: name };
    }
  }
  return null;
}

function resolvePostSection(post) {
  var helper = hexo._parchmentSpecialSections;
  if (helper && typeof helper.getPostSection === 'function') {
    return helper.getPostSection(post);
  }
  return findPostSectionFallback(post);
}

hexo.extend.generator.register('search-index', function (locals) {
  var posts = locals.posts.sort('-date').map(function (post) {
    var sec = resolvePostSection(post);
    return {
      title: post.title || '(无标题)',
      url: hexo.config.root + post.path,
      date: post.date ? post.date.format('YYYY-MM-DD') : '',
      categories: post.categories ? post.categories.map(function (c) { return c.name; }) : [],
      tags: post.tags ? post.tags.map(function (t) { return t.name; }) : [],
      section: sec ? sec.name : '',
      hiddenFromRecent: Boolean(sec),
      excerpt: strip(post.excerpt).slice(0, 200),
      content: strip(post.content).slice(0, 5000)
    };
  });
  return {
    path: 'search.json',
    data: JSON.stringify({ posts: posts })
  };
});
