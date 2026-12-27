describe("New Transaction", () => {
  let sender: any;
  let receiver: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("filter", "users", {}).then((users: any) => {
      sender = users[0];
      receiver = users[1];

      cy.loginByApi(sender.username);
    });
  });

  it("navigates to the new transaction form and searches for a contact", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(receiver.firstName);
    cy.getBySel(`user-list-item-${receiver.id}`).should("be.visible");

    cy.getBySel(`user-list-item-${receiver.id}`).click();
    cy.getBySel("transaction-create-form").should("be.visible");
    cy.contains(`${receiver.firstName} ${receiver.lastName}`).should("be.visible");
  });

  it("submits a payment transaction and returns to transactions feed", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${receiver.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Lunch payment");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.contains("Paid $50.00 for Lunch payment").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("eq", "/");
  });

  it("submits a request transaction and resets to create another transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${receiver.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("30");
    cy.getBySel("transaction-create-description-input").type("Dinner request");
    cy.getBySel("transaction-create-submit-request").click();

    cy.contains("Requested $30.00 for Dinner request").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("displays form validation errors for missing amount and description", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${receiver.id}`).click();

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.contains("Please enter a valid amount").should("be.visible");

    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
  });
});
