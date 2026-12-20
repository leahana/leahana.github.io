'use strict';

const { json } = require('node:stream/consumers');

hexo.extend.generator.register('knowledge-graph', function () {
  const search = this.theme.config.search;
  const indexPath = search.path.index_file;
  return {
    path: 'knowledge-graph/index.html',
    // Hexo runs generators in parallel. Read the live route only when the page
    // is requested, after Kratos has registered this generation's search index.
    data: async () => {
      const index = this.route.get(indexPath);
      if (!index) throw new Error(`Knowledge graph requires the local search index: ${indexPath}`);
      const { renderBlogGraph } = require('../sites/knowledge-graph/render.cjs');
      return renderBlogGraph(await json(index), this.config.root);
    },
  };
});
