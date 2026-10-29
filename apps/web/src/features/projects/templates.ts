export type Template = { id: string; title: string; blurb: string; tint: string; prompt: string };

export const TEMPLATES: Template[] = [
  {
    id: "recipes",
    title: "Recipe book",
    blurb: "Save recipes and build a shopping list",
    tint: "#ffe08a",
    prompt:
      "A recipe book. I can save recipes with ingredients, steps and a cooking time, search them by ingredient, scale the servings and add ingredients to one shopping list that I can tick off.",
  },
  {
    id: "landing",
    title: "Landing page",
    blurb: "A product page with pricing and questions",
    tint: "#e8cfba",
    prompt:
      "A landing page for a coffee subscription. It has a headline with a call to action, three benefits, how it works in three steps, two pricing plans, customer quotes, common questions and a newsletter form.",
  },
  {
    id: "store",
    title: "Micro storefront",
    blurb: "Products, a cart and a checkout page",
    tint: "#ffd3c4",
    prompt:
      "A storefront for a small ceramics shop. It has a product grid with filters, a page for each product, a cart that stays in the browser and a checkout page that shows an order summary without taking payment.",
  },
  {
    id: "dashboard",
    title: "SaaS dashboard",
    blurb: "Revenue, users and recent orders",
    tint: "#c9d0ff",
    prompt:
      "A dashboard for a small SaaS business. It shows revenue, new users and orders for the week, a daily chart I can switch between them, and a list of recent orders I can search. Start with sample data.",
  },
  {
    id: "habits",
    title: "Habit tracker",
    blurb: "Daily check-ins, streaks and a weekly view",
    tint: "#bfe8cf",
    prompt:
      "A habit tracker. I can add habits with a name and a colour, tick them off for today, and see the current streak for each one. Show the last seven days as a grid and keep everything in the browser.",
  },
  {
    id: "budget",
    title: "Budget planner",
    blurb: "Income, spending and where the money went",
    tint: "#bcd9ff",
    prompt:
      "A personal budget planner. I can add income and expenses with an amount, a category and a date. Show this month's balance, a chart of spending by category and a list I can filter and edit.",
  },
  {
    id: "board",
    title: "Project board",
    blurb: "Columns, cards and drag and drop",
    tint: "#ffcbb5",
    prompt:
      "A project board with the columns To do, Doing and Done. Cards have a title, a description, a label and a due date. I can drag cards between columns, edit them and search for them.",
  },
  {
    id: "crm",
    title: "Small CRM",
    blurb: "Contacts, deals and a sales pipeline",
    tint: "#dccfff",
    prompt:
      "A small CRM with three screens: contacts, deals and a dashboard. Contacts have notes and a company. Deals move through a pipeline with stages and values. The dashboard shows open deals, won value and recent activity.",
  },
];
