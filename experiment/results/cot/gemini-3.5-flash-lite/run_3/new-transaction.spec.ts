describe("New Transaction", () => {
  beforeEach(() => {
    cy.task("db:seed");
    // Use database helper to fetch test users seeded in the database
    cy.database("find", "users", { username: "tara_sipes" }).then((sender: any) => {
      cy.database("find", "users", { username: "heath_block" }).then((receiver: any) => {
        cy.wrap(sender).as("sender");
        cy.wrap(receiver).as("receiver");
      });
    });
    cy.loginByXstate("tara_sipes");
    cy.visit("/transaction/new");
  });

  it("displays validations for amount and description fields", function () {
    cy.getBySel("user-list-search-input").type(this.receiver.firstName);
    cy.getBySel(`user-list-item-${this.receiver.id}`).click();

    // Verify submit buttons are disabled initially
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Type in amount and clear it to trigger error validation
    cy.getBySel("transaction-create-amount-input").type("10").clear();
    cy.getBySel("transaction-create-description-input").type("Dinner");

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
  });

  it("submits a payment transaction to a contact successfully", function () {
    cy.getBySel("user-list-search-input").type(this.receiver.firstName);
    cy.getBySel(`user-list-item-${this.receiver.id}`).should("be.visible");
    cy.getBySel(`user-list-item-${this.receiver.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("35.00");
    cy.getBySel("transaction-create-description-input").type("Dinner payment");

    cy.getBySel("transaction-create-submit-payment").click();

    // Verify snackbar message
    cy.getBySelLike("snackbar").should("contain", "Transaction Submitted!");

    // Verify completion step
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    // Return to transactions and verify
    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySelLike("transaction-item").should("contain", "Dinner payment");
  });

  it("submits a request transaction to a contact successfully", function () {
    cy.getBySel("user-list-search-input").type(this.receiver.firstName);
    cy.getBySel(`user-list-item-${this.receiver.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("150.00");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");

    cy.getBySel("transaction-create-submit-request").click();

    // Verify snackbar message
    cy.getBySelLike("snackbar").should("contain", "Transaction Submitted!");

    // Verify completion step and ability to create another transaction
    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("allows searching for contacts in the user list", function () {
    cy.getBySel("user-list-search-input").type("Heath");
    cy.getBySel(`user-list-item-${this.receiver.id}`).should("be.visible");
    cy.getBySel("user-list-search-input").clear();
    cy.getBySel("user-list-search-input").type("NonExistentUser12345");
    cy.getBySelLike("user-list-item").should("not.exist");
  });
});
