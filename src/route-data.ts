import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

export const onRequest = defineRouteMiddleware(({ locals }) => {
  const route = locals.starlightRoute;
  if (route.id !== '404') return;
  // A missing URL has no canonical article and should not appear in search.
  route.head = route.head.filter(({ attrs }) =>
    attrs?.rel !== 'canonical' && attrs?.property !== 'og:url');
  route.head.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } });
});
