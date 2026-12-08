import { getContainerRenderer } from '@astrojs/preact/container-renderer';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { loadRenderers } from 'astro:container';
import { parse, type HTMLElement } from 'node-html-parser';

type Renderable = Parameters<AstroContainer['renderToString']>[0];

let containerPromise: Promise<AstroContainer> | undefined;

function getContainer(): Promise<AstroContainer> {
  containerPromise ??= loadRenderers([getContainerRenderer()]).then((renderers) =>
    AstroContainer.create({ renderers }),
  );
  return containerPromise;
}

/** Render một component Astro hoặc island Preact thành HTML tĩnh rồi parse. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown> = {},
): Promise<HTMLElement> {
  const container = await getContainer();
  const html = await container.renderToString(component as Renderable, { props });
  return parse(html);
}

/** Render một trang Astro thành Response (status, header) bằng Container API, kèm `locals`. */
export async function renderPage(
  page: unknown,
  options: { locals?: Partial<App.Locals>; url?: string } = {},
): Promise<Response> {
  const container = await getContainer();
  return container.renderToResponse(page as Renderable, {
    locals: options.locals as App.Locals,
    request: new Request(options.url ?? 'https://example.com/admin'),
  });
}
