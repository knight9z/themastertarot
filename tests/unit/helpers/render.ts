import { getContainerRenderer } from '@astrojs/preact';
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
