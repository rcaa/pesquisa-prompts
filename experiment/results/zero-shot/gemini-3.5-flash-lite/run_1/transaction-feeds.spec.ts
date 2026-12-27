import { addDays, subDays } from "date-fns";

describe("Transaction Feeds", function () {
  let user: any;

  beforeEach(function () {
    cy.task("db:seed");
    cy.database("find", "users", { username: "Heath93" }).then((u) => {
      user = u;
    });
  });

  it("renders public, contacts, and personal transaction feeds", function () {
    cy.loginByXstate(user.username);

    // Verify default public feed ("Everyone")
    cy.url().should("include", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to contacts feed ("Friends")
    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to personal feed ("Mine")
    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/personal");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("filters transactions by date range", function () {
    cy.loginByXstate(user.username);

    const startDate = subDays(new Date(), 7);
    const endDate = new Date();

    cy.pickDateRange(startDate, endDate);

    // Verify date filter is applied and list updates
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date:");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Clear date filter
    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
  });

  it("filters transactions by amount range", function () {
    cy.loginByXstate(user.username);

    // Set amount range between $10 and $50
    cy.setTransactionAmountRange(10, 50);

    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount:");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Clear amount range filter
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $0.00 - $100.00");
  });

  it("navigates through transaction feed pages with pagination", function () {
    cy.loginByXstate(user.username);

    // Ensure we are on the public feed and pagination controls are present if available
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Trigger next page via xstate service if applicable or verify infinite scroll / pagination elements
    cy.nextTransactionFeedPage("publicTransactionsService", 2);
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });
});
