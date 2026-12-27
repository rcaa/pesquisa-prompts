describe("Transaction Feeds", () => {
  let ctx: {
    user?: any;
    contact?: any;
  } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Heath93" }).then((user: any) => {
      ctx.user = user;
    });

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      ctx.contact = user;
    });

    cy.loginByApi("Heath93");
    cy.visit("/");
  });

  describe("Feed Navigation and Tab Switching", () => {
    it("renders the public feed (Everyone tab) by default", () => {
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.location("pathname").should("be.oneOf", ["/", "/public"]);
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to contacts feed (Friends tab) and displays transactions", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to personal feed (Mine tab) and displays transactions", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });
  });

  describe("Feed Pagination", () => {
    it("paginates the public transaction feed", () => {
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("publicTransactionService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });

    it("paginates the contacts transaction feed", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("contactsTransactionService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });

    it("paginates the personal transaction feed", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;
        cy.nextTransactionFeedPage("personalTransactionService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });
  });

  describe("Transaction List Filtering", () => {
    it("filters transactions by date range and allows clearing the filter", () => {
      const startDate = new Date("2019-12-01");
      const endDate = new Date("2021-12-31");

      cy.pickDateRange(startDate, endDate);
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
    });

    it("filters transactions by amount range and allows clearing the filter", () => {
      cy.setTransactionAmountRange(200, 800);
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$200 - $800");

      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "$0 - $1,000");
    });
  });

  describe("Transaction Details & Navigation Drawer", () => {
    it("navigates to transaction detail view when an item is clicked", () => {
      cy.getBySelLike("transaction-item").first().click();
      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
    });

    it("displays user information in the navigation drawer", () => {
      cy.getBySel("sidenav-username").should("contain", ctx.user.username);
      cy.getBySel("sidenav-user-full-name").should(
        "contain",
        `${ctx.user.firstName} ${ctx.user.lastName}`
      );
    });

    it("toggles navigation drawer on mobile viewport", () => {
      cy.viewport("iphone-6");
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-username").should("be.visible").and("contain", ctx.user.username);
      cy.getBySel("sidenav-toggle").click({ force: true });
    });
  });
});
