describe("New Transaction", () => {
  let authenticatedUser: any;
  let targetUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      authenticatedUser = user;
      cy.loginByXstate(authenticatedUser.username);
    });

    cy.database("find", "users", { username: "Devon_Becker" }).then((user: any) => {
      targetUser = user;
    });

    cy.visit("/transaction/new");
  });

  it("navigates to the new transaction form and searches for a contact", () => {
    cy.getBySel("user-list-search-input").type(targetUser.firstName);
    cy.getBySel(`user-list-item-${targetUser.id}`).should("be.visible");
    cy.getBySel(`user-list-item-${targetUser.id}`).contains(targetUser.firstName);
  });

  it("submits a payment transaction", () => {
    cy.getBySel("user-list-search-input").type(targetUser.firstName);
    cy.getBySel(`user-list-item-${targetUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner and drinks");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.contains(`Paid $35.00 for Dinner and drinks`).should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
  });

  it("submits a request transaction", () => {
    cy.getBySel("user-list-search-input").type(targetUser.firstName);
    cy.getBySel(`user-list-item-${targetUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Concert ticket reimbursement");
    cy.getBySel("transaction-create-submit-request").click();

    cy.contains(`Requested $50.00 for Concert ticket reimbursement`).should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
  });

  it("displays form validation errors for missing or invalid fields", () => {
    cy.getBySel(`user-list-item-${targetUser.id}`).click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.contains("Please enter a valid amount").should("be.visible");

    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });

  it("allows creating another transaction after completing one", () => {
    cy.getBySel(`user-list-item-${targetUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("navigates back to main transactions list after transaction completion", () => {
    cy.getBySel(`user-list-item-${targetUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-description-input").type("Groceries");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
  });
});
