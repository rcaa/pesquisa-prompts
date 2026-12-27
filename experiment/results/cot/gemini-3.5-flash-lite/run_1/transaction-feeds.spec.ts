describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");
    // Login as a seeded user with transactions
    cy.loginByXstate("johndoe");
  });

  it("renders public, contacts, and personal transaction feeds and allows tab navigation", () => {
    // 1. Verify default Public ("Everyone") feed is loaded
    cy.url().should("include", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // 2. Navigate to Friends ("Contacts") feed
    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("exist");

    // 3. Navigate to Mine ("Personal") feed
    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/personal");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("exist");

    // 4. Return to Public feed
    cy.getBySel("nav-public-tab").click();
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
  });

  it("allows filtering transactions by amount range", () => {
    cy.visit("/");
    cy.getBySel("list-skeleton").should("not.be.visible");

    // Open amount range filter and set range using custom command
    cy.setTransactionAmountRange(10, 50);

    // Verify filter chip displays amount range
    cy.getBySel("transaction-list-filter-amount-range-button")
      .should("be.visible")
      .and("contain", "Amount:");

    // Verify filtered transaction items are displayed
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Clear or verify filter interaction
    cy.getBySel("transaction-list-filter-amount-range-button").click();
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
  });

  it("allows filtering transactions by date range", () => {
    cy.visit("/");
    cy.getBySel("list-skeleton").should("not.be.visible");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);
    const endDate = new Date();

    // Pick date range using custom command
    cy.pickDateRange(startDate, endDate);

    // Verify date filter chip is active
    cy.getBySel("transaction-list-filter-date-range-button").should("exist");
  });

  it("displays transaction details including likes, comments, and amount", () => {
    cy.visit("/");
    cy.getBySel("list-skeleton").should("not.be.visible");

    // Grab the first transaction item
    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
        cy.getBySelLike("transaction-amount").should("be.visible");
      });

    // Click on the first transaction to view details
    cy.getBySelLike("transaction-item").first().click();
    cy.url().should("include", "/transaction/");
  });
});
