// Ready starters and sections. Each section returns fresh elements (new ids every time) so it can be dropped in more
// than once. Copy is written to be replaced: square-bracket placeholders mark what the owner must fill in.
import {normalizeProject, newId, PROJECT_VERSION} from './model.js';

const el = (type, props = {}, extra = {}) => ({id: newId(type.slice(0, 3)), type, props, ...extra});
const box = (type, children, style = {}, extra = {}) => ({id: newId(type.slice(0, 3)), type, children, style: {base: style}, ...extra});

export const SECTIONS = Object.freeze({
  hero: {name: 'Hero', build: () => box('section', [el('text', {text: '[A SHORT LABEL]'}, {name: 'Eyebrow', style: {base: {fontSize: '0.8rem', letterSpacing: '0.12em', textTransform: 'uppercase'}}}), el('heading', {text: '[Your headline]', level: 1}, {name: 'Headline'}), el('text', {text: '[One sentence about what you offer.]'}, {name: 'Lede'}), el('button', {text: '[Call to action]'}, {name: 'Call to action', actions: [{kind: 'scrollTo', target: 'contact'}]})], {padding: '64px 24px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start'}, {name: 'Hero'})},
  features: {name: 'Three features', build: () => box('columns', [1, 2, 3].map(n => box('container', [el('heading', {text: '[Feature ' + n + ']', level: 3}), el('text', {text: '[What it does for people.]'})], {padding: '20px', borderRadius: '16px', background: 'var(--color-card)', display: 'flex', flexDirection: 'column', gap: '8px'})), {padding: '24px'}, {name: 'Features', props: {count: 3}})},
  faq: {name: 'Questions and answers', build: () => box('section', [el('heading', {text: 'Questions', level: 2}), ...[1, 2].flatMap(n => { const id = 'faq-answer-' + newId('a').slice(-6); return [el('button', {text: '[Question ' + n + ']'}, {actions: [{kind: 'toggle', target: id}]}), el('text', {text: '[Answer ' + n + ']'}, {attrs: {id}, hidden: true})]; })], {padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-start'}, {name: 'FAQ'})},
  contact: {name: 'Contact form', build: () => box('section', [el('heading', {text: 'Get in touch', level: 2}), box('form', [el('input', {label: 'Name', name: 'name', required: true}), el('input', {label: 'Email', name: 'email', type: 'email', required: true}), el('textarea', {label: 'Message', name: 'message', required: true}), el('button', {text: 'Send'})], {maxWidth: '520px'}, {props: {action: '', method: 'post', successText: 'Thank you, we will reply soon.'}})], {padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: '16px'}, {name: 'Contact', attrs: {id: 'contact'}})},
  footer: {name: 'Footer', build: () => box('footer', [el('text', {text: '© [Year] [Your name]'}), el('link', {text: 'Back to top', href: '#main'})], {padding: '24px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px'}, {name: 'Footer'})},
  gallery: {name: 'Image gallery', build: () => box('columns', [1, 2, 3].map(n => el('image', {src: '', alt: '[Describe photo ' + n + ']'}, {style: {base: {aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: '12px', background: '#d9d4c7'}}})), {padding: '24px'}, {name: 'Gallery', props: {count: 3}})},
  map: {name: 'Map', build: () => box('section', [el('heading', {text: 'Find us', level: 2}), el('embed', {src: 'https://www.openstreetmap.org/export/embed.html?bbox=114.15%2C22.27%2C114.18%2C22.29', title: 'Map', height: 320})], {padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px'}, {name: 'Map'})}
});

const page = (id, name, route, children) => ({id, name, route, title: name, root: box('container', children, {maxWidth: '1100px', margin: '0 auto'}, {id: id + '-root', name: 'Page'})});

export const STARTERS = Object.freeze([
  {id: 'landing', name: 'Landing page', description: 'Hero, three features, questions, contact form and footer on one page.',
    build: name => normalizeProject({version: PROJECT_VERSION, name, tokens: {colors: {primary: '#2d5a3d', surface: '#fbf8f1', text: '#1f2420', card: '#f0ece1'}, fonts: {body: 'system-ui, sans-serif', heading: 'Georgia, serif'}, space: {}}, dataSources: [],
      pages: [page('home', 'Home', '/', ['hero', 'features', 'faq', 'contact', 'footer'].map(k => SECTIONS[k].build()))]})},
  {id: 'menu', name: 'Menu with data', description: 'A home page and a menu page that lists items from a data source you can edit.',
    build: name => normalizeProject({version: PROJECT_VERSION, name, tokens: {colors: {primary: '#8a3b12', surface: '#fff8ef', text: '#2a1d14', card: '#f7e8d6'}, fonts: {body: 'system-ui, sans-serif', heading: 'Georgia, serif'}, space: {}},
      dataSources: [{id: 'menu', name: 'Menu', data: {items: [{name: '[Item one]', description: '[What is in it]', price: '[Price]'}, {name: '[Item two]', description: '[What is in it]', price: '[Price]'}]}}],
      pages: [page('home', 'Home', '/', [SECTIONS.hero.build(), box('section', [el('link', {text: 'See the menu', href: '/menu'})], {padding: '0 24px 24px'}), SECTIONS.map.build(), SECTIONS.footer.build()]),
        page('menu', 'Menu', '/menu', [el('heading', {text: 'Menu', level: 1}, {style: {base: {padding: '32px 24px 8px'}}}), box('repeater', [box('container', [el('heading', {text: '{{name}}', level: 3}), el('text', {text: '{{description}}'}), el('text', {text: '{{price}}'}, {style: {base: {fontWeight: '600'}}})], {padding: '16px', borderRadius: '14px', background: 'var(--color-card)', display: 'flex', flexDirection: 'column', gap: '4px'})], {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px', padding: '16px 24px'}, {name: 'Menu items', bind: {source: 'menu', path: 'items'}, style: {base: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px', padding: '16px 24px'}, phone: {gridTemplateColumns: 'minmax(0, 1fr)'}}}), SECTIONS.footer.build()])]})},
  {id: 'portfolio', name: 'Portfolio', description: 'An introduction, a gallery and a contact form.',
    build: name => normalizeProject({version: PROJECT_VERSION, name, tokens: {colors: {primary: '#3a4f8a', surface: '#f7f8fb', text: '#1b1f2b', card: '#e9ecf5'}, fonts: {body: 'system-ui, sans-serif', heading: 'system-ui, sans-serif'}, space: {}}, dataSources: [],
      pages: [page('home', 'Home', '/', [SECTIONS.hero.build(), SECTIONS.gallery.build(), SECTIONS.contact.build(), SECTIONS.footer.build()])]})}
]);
