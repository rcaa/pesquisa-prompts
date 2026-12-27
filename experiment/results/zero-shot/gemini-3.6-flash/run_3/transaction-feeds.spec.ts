describe("Transaction Feeds", () => {
  let authenticatedUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user) => {
      authenticatedUser = user;
      cy.loginByXstate(authenticatedUser.username);
    });
  });

  describe("Feed Navigation Tabs", () => {
    it("renders the public transactions feed by default (Everyone tab)", () => {
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("navigates to contacts transactions feed (Friends tab)", () => {
      cy.getBySel("nav-contacts-tab").click();
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("exist");
    });

    it("navigates to personal transactions feed (Mine tab)", () => {
      cy.getBySel("nav-personal-tab").click();
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("exist");
    });
  });

  describe("Transaction Feed Filtering", () => {
    it("filters transactions by date range and clears filter", () => {
      const startDate = new Date("2019-12-01");
      const endDate = new Date("2020-12-31");

      cy.pickDateRange(startDate, endDate);
      cy.getBySelLike("transaction-item").should("exist");

      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
    });

    it("filters transactions by amount range and clears filter", () => {
      cy.setTransactionAmountRange(200, 800);
      cy.getBySelLike("transaction-item").should("exist");

      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );
    });

    it("allows combining date range and amount range filters", () => {
      const startDate = new Date("2019-12-01");
      const endDate = new Date("2020-12-31");

      cy.pickDateRange(startDate, endDate);
      cy.setTransactionAmountRange(100, 500);

      cy.getBySelLike("transaction-item").should("exist");
    });
  });

  describe("Feed Pagination", () => {
    it("fetches the next page of public transactions feed", () => {
      cy.getBySelLike("transaction-item").then((initialItems) => {
        const initialCount = initialItems.length;

        cy.nextTransactionFeedPage("publicTransactionFeedService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });

    it("fetches the next page of personal transactions feed", () => {
      cy.getBySel("nav-personal-tab").click();

      cy.getBySelLike("transaction-item").then((initialItems) => {
        const initialCount = initialItems.length;

        cy.nextTransactionFeedPage("personalTransactionFeedService", 2);
        cy.getBySelLike("transaction-item").should("have.length.greaterThan", initialCount);
      });
    });
  });
});
