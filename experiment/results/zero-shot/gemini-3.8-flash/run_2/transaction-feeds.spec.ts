import { User } from "../../../src/models";

describe("Transaction Feeds", () => {
  interface TestContext {
    user?: User;
  }

  const ctx: TestContext = {};

  beforeEach(() => {
    cy.viewport(1280, 1000);
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");

    cy.database("find", "users").then((user: User) => {
      ctx.user = user;
      return cy.loginByXstate(ctx.user.username);
    });
  });

  describe("browsing transaction feeds", () => {
    it("renders and navigates between the transaction feed tabs (Public, Contacts, Personal)", () => {
      // Default feed on load is Public ("Everyone")
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Friends (Contacts) feed
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Mine (Personal) feed
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Back to Public ("Everyone") feed
      cy.getBySel("nav-public-tab").click();
      cy.wait("@publicTransactions");
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("displays transaction item details and navigates to transaction view on click", () => {
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item")
        .first()
        .within(() => {
          cy.getBySel("transaction-like-count").should("be.visible");
          cy.getBySel("transaction-comment-count").should("be.visible");
        });

      cy.getBySelLike("transaction-item").first().click();
      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
    });
  });

  describe("pagination", () => {
    it("paginates public transaction feed", () => {
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length", 10);

      cy.nextTransactionFeedPage("publicTransactionService", 2);
      cy.wait("@publicTransactions");
      cy.getBySelLike("transaction-item").should("have.length", 20);
    });

    it("paginates personal transaction feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");

      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("personalTransactionService", 2);
        cy.wait("@personalTransactions");
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });
  });

  describe("transaction list filtering", () => {
    it("filters transactions by date range", () => {
      const dateRangeStart = new Date(2019, 11, 1);
      const dateRangeEnd = new Date(2019, 11, 5);

      cy.pickDateRange(dateRangeStart, dateRangeEnd);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
    });

    it("clears date range filter", () => {
      const dateRangeStart = new Date(2019, 11, 1);
      const dateRangeEnd = new Date(2019, 11, 5);

      cy.pickDateRange(dateRangeStart, dateRangeEnd);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").click({ force: true });
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-range-button")
        .should("be.visible")
        .and("contain", "ALL");
    });

    it("filters transactions by amount range", () => {
      cy.setTransactionAmountRange(200, 800);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-text").should("contain", "$200 - $800");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$200 - $800");
    });

    it("clears amount range filter", () => {
      cy.setTransactionAmountRange(200, 800);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-text").should("contain", "$0 - $1,000");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$0 - $1,000");
    });

    it("filters transactions by date range and amount range combined", () => {
      const dateRangeStart = new Date(2019, 11, 1);
      const dateRangeEnd = new Date(2019, 11, 5);

      cy.pickDateRange(dateRangeStart, dateRangeEnd);
      cy.wait("@publicTransactions");

      cy.setTransactionAmountRange(200, 800);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$200 - $800");
    });

    it("displays empty state when no transactions match date range filter", () => {
      const dateRangeStart = new Date(2010, 0, 1);
      const dateRangeEnd = new Date(2010, 0, 5);

      cy.pickDateRange(dateRangeStart, dateRangeEnd);
      cy.wait("@publicTransactions");

      cy.getBySel("empty-list-header").should("be.visible");
      cy.getBySelLike("transaction-item").should("not.exist");
    });
  });

  describe("navigation drawer and responsive layout", () => {
    beforeEach(() => {
      cy.viewport("iphone-6");
    });

    it("toggles the navigation drawer on mobile viewports", () => {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("be.visible");
      cy.getBySel("sidenav-toggle").click({ force: true });
    });

    it("opens and closes date range filter drawer on mobile viewports", () => {
      cy.getBySel("transaction-list-filter-date-range-button").click({ force: true });
      cy.getBySel("date-range-filter-drawer").should("be.visible");

      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes amount range filter drawer on mobile viewports", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").click({ force: true });
      cy.getBySel("amount-range-filter-drawer").should("be.visible");

      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});
