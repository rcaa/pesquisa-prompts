describe("New Transaction", () => {
  let sender: any;
  let receiver: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      sender = user;
    });

    cy.database("find", "users", { username: "Edgar98" }).then((user: any) => {
      receiver = user;
      cy.loginByApi(sender.username);
      cy.visit("/transaction/new");
    });
  });

  it("navigates to the new transaction screen, searches/selects a user, and submits a payment", () => {
    // Step 1: Select Contact
    cy.getBySel("user-list-search-input").type(receiver.firstName);
    cy.getBySel(`user-list-item-${receiver.id}`).should("be.visible").click();

    // Step 2: Payment Details
    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Coffee and pastries");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled").click();

    // Step 3: Complete & Confirmation
    cy.contains(`Paid $35.00 for Coffee and pastries`).should("be.visible");
    cy.contains("Transaction Submitted!").should("be.visible");
  });

  it("submits a payment request transaction to a user", () => {
    // Step 1: Select Contact
    cy.getBySel(`user-list-item-${receiver.id}`).click();

    // Step 2: Request Details
    cy.getBySel("transaction-create-amount-input").type("120");
    cy.getBySel("transaction-create-description-input").type("Concert ticket split");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled").click();

    // Step 3: Complete & Confirmation
    cy.contains(`Requested $120.00 for Concert ticket split`).should("be.visible");
    cy.contains("Transaction Submitted!").should("be.visible");
  });

  it("allows returning to the transaction feed after completing a transaction", () => {
    cy.getBySel(`user-list-item-${receiver.id}`).click();
    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Lunch");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("eq", "/");
  });

  it("allows creating another transaction after completing one", () => {
    cy.getBySel(`user-list-item-${receiver.id}`).click();
    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-description-input").type("Taxi fare");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.location("pathname").should("eq", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("validates form fields and disables submit buttons when inputs are missing", () => {
    cy.getBySel(`user-list-item-${receiver.id}`).click();

    // Submit buttons should initially be disabled
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Touch amount field and leave empty
    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.contains("Please enter a valid amount").should("be.visible");

    // Touch description field and leave empty
    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    // Provide amount only
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Provide description -> buttons become active
    cy.getBySel("transaction-create-description-input").type("Dinner");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });

  it("filters the user contact list based on search query", () => {
    cy.getBySel("user-list-search-input").type(receiver.username);
    cy.getBySel(`user-list-item-${receiver.id}`).should("be.visible");

    // Search for non-existent user query
    cy.getBySel("user-list-search-input").clear().type("NonExistentUser12345");
    cy.getBySel(`user-list-item-${receiver.id}`).should("not.exist");
  });
});
