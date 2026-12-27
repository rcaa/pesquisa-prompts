/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  const ctx: { authenticatedUser?: any } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");
    cy.route("GET", /^\/transactions(\?.*)?$/).as("personalTransactions");

    cy.database("find", "users").then((user: any) => {
      ctx.authenticatedUser = user;
      cy.loginByXstate(ctx.authenticatedUser.username);
    });
  });

  describe("Feed Navigation and Tab Switching", () => {
    it("renders the public feed by default and displays transactions", () => {
      cy.location("pathname").should("match", /\/($|public)/);
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("navigates between Public (Everyone), Contacts (Friends), and Personal (Mine) feeds", () => {
      // 1. Initial Everyone (Public) tab
      cy.location("pathname").should("match", /\/($|public)/);
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // 2. Switch to Friends (Contacts) tab
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // 3. Switch to Mine (Personal) tab
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // 4. Return to Everyone (Public) tab
      cy.getBySel("nav-public-tab").click();
      cy.wait("@publicTransactions");
      cy.location("pathname").should("match", /\/($|public)/);
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("navigates to transaction detail view when a transaction item is clicked", () => {
      cy.getBySelLike("transaction-item").first().click();
      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
      cy.getBySel("transaction-detail-header").should("be.visible");
    });
  });

  describe("Feed Pagination", () => {
    it("fetches and appends the next page of transactions in the feed", () => {
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;

        cy.nextTransactionFeedPage("publicTransactionsService", 2);
        cy.wait("@publicTransactions");

        cy.getBySelLike("transaction-item").should(
          "have.length.greaterThan",
          initialCount
        );
      });
    });
  });

  describe("Amount Range Filter", () => {
    it("filters transactions by amount range and updates the button label", () => {
      // Setting amount range to $20 - $80 (values 200, 800)
      cy.setTransactionAmountRange(200, 800);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $20-$80"
      );
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("clears the amount range filter and restores full amount range", () => {
      cy.setTransactionAmountRange(200, 800);
      cy.wait("@publicTransactions");
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $20-$80"
      );

      cy.getBySel("transaction-list-filter-amount-clear-button").click({
        force: true,
      });
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0-$100"
      );
    });
  });

  describe("Date Range Filter", () => {
    it("filters transactions by date range and clears the filter", () => {
      const startDate = new Date("2019-12-01");
      const endDate = new Date("2019-12-05");

      cy.pickDateRange(startDate, endDate);
      cy.clock().invoke("restore");
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

      cy.getBySel("transaction-list-filter-date-clear-button").click({ force: true });
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-range-button").should(
        "contain",
        "Date: ALL"
      );
    });
  });

  describe("Empty Feed State", () => {
    it("renders empty state header when no transactions match the query", () => {
      cy.route("GET", "/transactions/public*", {
        pageData: {
          page: 1,
          limit: 10,
          hasNextPages: false,
          totalPages: 0,
        },
        results: [],
      }).as("emptyPublicTransactions");

      cy.visit("/");
      cy.wait("@emptyPublicTransactions");

      cy.getBySel("empty-list-header").should("be.visible");
      cy.getBySelLike("transaction-item").should("not.exist");
    });
  });

  describe("Mobile Responsive Filter Drawers", () => {
    beforeEach(() => {
      cy.viewport("iphone-6");
    });

    it("opens and closes the date range filter drawer on mobile viewports", () => {
      cy.getBySel("transaction-list-filter-date-range-button").click({
        force: true,
      });
      cy.getBySel("date-range-filter-drawer").should("be.visible");

      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes the amount range filter drawer on mobile viewports", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").click({
        force: true,
      });
      cy.getBySel("amount-range-filter-drawer").should("be.visible");

      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});
