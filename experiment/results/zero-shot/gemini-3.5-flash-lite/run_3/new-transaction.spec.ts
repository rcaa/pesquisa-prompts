describe("New Transaction", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
  });

  it("submits a payment transaction to a contact", () => {
    cy.loginByXstate("johndoe");
    cy.getBySel("nav-top-new-transaction").click();

    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").type("Devon Becker");
    cy.getBySelLike("user-list-item").should("have.length", 1);
    cy.getBySelLike("user-list-item").click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner and drinks");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySelLike("transaction-item").should("contain", "Dinner and drinks");
  });

  it("submits a request transaction to a contact", () => {
    cy.loginByXstate("johndoe");
    cy.getBySel("nav-top-new-transaction").click();

    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").type("Katharina Bernier");
    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").type("150");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");
    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction");

    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySelLike("transaction-item").should("contain", "Concert tickets");
  });

  it("displays validation errors for empty amount and description in transaction form", () => {
    cy.loginByXstate("johndoe");
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySelLike("user-list-item").first().click();

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.getBySel("transaction-create-description-input").focus().blur();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });
});
