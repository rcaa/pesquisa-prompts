describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", {}).then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("should display a list of bank accounts for the authenticated user", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
  });

  it("should navigate to create bank account form and submit a new bank account", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("eq", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("Chase Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.location("pathname").should("eq", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "Chase Test Bank");
  });

  it("should display validation errors for empty and invalid input fields", () => {
    cy.visit("/bankaccounts/new");

    // Bank Name validation
    cy.getBySel("bankaccount-bankName-input").type("Bank").find("input").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    cy.getBySel("bankaccount-bankName-input").find("input").clear().blur();
    cy.contains("Enter a bank name").should("be.visible");

    // Routing Number validation
    cy.getBySel("bankaccount-routingNumber-input").type("12345").find("input").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    cy.getBySel("bankaccount-routingNumber-input").find("input").clear().blur();
    cy.contains("Enter a valid bank routing number").should("be.visible");

    // Account Number validation
    cy.getBySel("bankaccount-accountNumber-input").type("1234").find("input").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    cy.getBySel("bankaccount-accountNumber-input").type("56789012345").find("input").blur();
    cy.contains("Must contain no more than 12 digits").should("be.visible");

    cy.getBySel("bankaccount-accountNumber-input").find("input").clear().blur();
    cy.contains("Enter a valid bank account number").should("be.visible");

    // Submit button should be disabled when form is invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should soft delete an existing bank account", () => {
    cy.visit("/bankaccounts");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .should("contain", "(Deleted)");
  });
});
