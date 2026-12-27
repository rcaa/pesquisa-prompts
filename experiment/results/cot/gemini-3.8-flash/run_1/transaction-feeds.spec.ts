describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");

    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });

    cy.getBySel("list-skeleton").should("not.be.visible");
  });

  describe("Feed Navigation and Browsing", () => {
    it("renders the default public feed and browses through contacts and personal feeds", () => {
      // Default feed is Everyone (public)
      cy.location("pathname").should("be.oneOf", ["/", "/public"]);
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Friends (contacts) feed
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Mine (personal) feed
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Return to Everyone (public) feed
      cy.getBySel("nav-public-tab").click();
      cy.wait("@publicTransactions");
      cy.location("pathname").should("equal", "/");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("displays transaction metadata including likes and comments count", () => {
      cy.getBySelLike("transaction-item")
        .first()
        .within(() => {
          cy.getBySel("transaction-like-count").should("be.visible");
          cy.getBySel("transaction-comment-count").should("be.visible");
        });
    });

    it("navigates to transaction detail view when clicking an item", () => {
      cy.getBySelLike("transaction-item").first().click();
      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
      cy.getBySel("main").should("be.visible");
    });
  });

  describe("Pagination", () => {
    it("loads the next page of transactions on the feed", () => {
      cy.getBySelLike("transaction-item")
        .its("length")
        .then((initialCount) => {
          cy.nextTransactionFeedPage("publicTransactionService", 2);
          cy.wait("@publicTransactions");
          cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
        });
    });
  });

  describe("Feed Filters", () => {
    it("filters transactions by date range, displays empty state, and clears filter", () => {
      // Pick a date range in the past with no seed data to verify filtering & empty state
      const startDate = new Date(2020, 0, 1);
      const endDate = new Date(2020, 0, 3);

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");

      // Verify date filter is active and empty list placeholder is displayed
      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
      cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Transactions");
      cy.getBySel("transaction-list-empty-create-transaction-button").should("be.visible");

      // Clear the date range filter
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");

      // Verify default filter state restored and transactions reappear
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "ALL");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("filters transactions by amount range and resets filter", () => {
      cy.setTransactionAmountRange(150, 600);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "$150 - $600"
      );
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      // Clear the amount range filter from the open popover
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "$0 - $1,000"
      );
      cy.get("body").type("{esc}");
    });
  });

  describe("Mobile Responsive Filter Drawers", () => {
    beforeEach(() => {
      cy.viewport("iphone-6");
    });

    it("opens and closes the date range filter drawer on mobile viewport", () => {
      cy.getBySel("transaction-list-filter-date-range-button").click();
      cy.getBySel("date-range-filter-drawer").should("be.visible");

      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes the amount range filter drawer on mobile viewport", () => {
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("amount-range-filter-drawer").should("be.visible");

      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});
