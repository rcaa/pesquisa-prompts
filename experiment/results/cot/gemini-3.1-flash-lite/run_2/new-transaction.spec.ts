describe("New Transaction", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Katharina_Bernier");
    cy.visit("/transaction/new");
  });

  it("should search for a user and navigate to the payment step", () => {
    cy.getBySel("user-list-search-input").type("Devon Becker");
    cy.getBySelLike("user-list-item-").should("have.length", 1);
    cy.getBySelLike("user-list-item-").click();
    cy.getBySel("transaction-create-amount-input").should("be.visible");
  });

  it("should validate the transaction form and disable submit buttons", () => {
    cy.getBySel("user-list-search-input").type("Devon Becker");
    cy.getBySelLike("user-list-item-").click();

    // Buttons should be disabled initially
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Fill amount but no description
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    // Fill description
    cy.getBySel("transaction-create-description-input").type("Dinner");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });

  it("should submit a payment transaction", () => {
    cy.getBySel("user-list-search-input").type("Devon Becker");
    cy.getBySelLike("user-list-item-").click();
    cy.getBySel("transaction-create-amount-input").type("100");
    cy.getBySel("transaction-create-description-input").type("Rent");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.contains("Paid $100.00 for Rent").should("be.visible");
  });

  it("should submit a request transaction", () => {
    cy.getBySel("user-list-search-input").type("Devon Becker");
    cy.getBySelLike("user-list-item-").click();
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-request").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.contains("Requested $50.00 for Coffee").should("be.visible");
  });

  it("should allow creating another transaction after completion", () => {
    cy.getBySel("user-list-search-input").type("Devon Becker");
    cy.getBySelLike("user-list-item-").click();
    cy.getBySel("transaction-create-amount-input").type("10");
    cy.getBySel("transaction-create-description-input").type("Tip");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
  });
});
